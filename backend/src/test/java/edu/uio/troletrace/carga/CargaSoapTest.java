package edu.uio.troletrace.carga;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Carga masiva desde el sistema externo por SOAP (EnviarLote en varios lotes + ConsultarCarga):
 * lo válido se inserta, lo repetido cuenta como duplicado sin detener la carga, lo malo se rechaza con su línea,
 * y el reporte queda en carga_datos / carga_error, visible por REST en el front principal.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CargaSoapTest {

    private static final String SOBRE = """
            <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="urn:troletrace:afluencia:v1">
              <soap:Header><t:Credencial><t:sistema>EPMTPQ-CONTADORES</t:sistema><t:clave>Contadores-Test-2026</t:clave></t:Credencial></soap:Header>
              <soap:Body>%s</soap:Body></soap:Envelope>""";

    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcTemplate jdbc;

    private static String registro(int linea, String parada, String fecha, String personas) {
        return "<t:registro linea=\"" + linea + "\"><t:codigoParada>" + parada + "</t:codigoParada><t:fechaHora>" + fecha
                + "</t:fechaHora><t:personasEspera>" + personas + "</t:personasEspera><t:ingresos>5</t:ingresos><t:salidas>2</t:salidas><t:sentido>SN</t:sentido></t:registro>";
    }

    private String enviar(String cuerpo) throws Exception {
        return mvc.perform(post("/ws/afluencia").contentType("text/xml").content(SOBRE.formatted(cuerpo)))
                .andReturn().getResponse().getContentAsString();
    }

    private static int numero(String xml, String elemento) {
        Matcher m = Pattern.compile("<" + elemento + ">(\\d+)</" + elemento + ">").matcher(xml);
        return m.find() ? Integer.parseInt(m.group(1)) : -1;
    }

    @Test
    void unaCargaEnDosLotesGuardaLoValidoCuentaDuplicadosYRechazaConNumeroDeLinea() throws Exception {
        String dia = LocalDate.now().minusDays(2) + "T";
        // Lote 1 (abre la carga): 3 válidas + 1 repetida dentro del mismo lote + 1 con fecha mal escrita
        String lote1 = "<t:EnviarLoteRequest><t:archivo>prueba.csv</t:archivo><t:totalFilas>8</t:totalFilas><t:numeroLote>1</t:numeroLote><t:ultimo>false</t:ultimo><t:registros>"
                + registro(2, "TR-10", dia + "07:00:00", "40") + registro(3, "TR-11", dia + "07:00:00", "30") + registro(4, "TR-12", dia + "07:00:00", "20")
                + registro(5, "TR-10", dia + "07:00:00", "41") + registro(6, "TR-13", "ayer", "15")
                + "</t:registros></t:EnviarLoteRequest>";
        String r1 = enviar(lote1);
        assertThat(r1).contains("<insertados>3</insertados>", "<duplicados>1</duplicados>", "<rechazados>1</rechazados>", "<estadoCarga>EN_PROCESO</estadoCarga>")
                .contains("<linea>5</linea><codigo>DUPLICADO</codigo>", "<linea>6</linea><codigo>FORMATO_FECHA</codigo>");
        int idCarga = numero(r1, "idCarga");

        // Lote 2 (último): parada inexistente, campo vacío y una válida
        String lote2 = "<t:EnviarLoteRequest><t:idCarga>" + idCarga + "</t:idCarga><t:numeroLote>2</t:numeroLote><t:ultimo>true</t:ultimo><t:registros>"
                + registro(7, "TR-99", dia + "07:05:00", "10") + registro(8, "TR-14", dia + "07:05:00", "") + registro(9, "TR-15", dia + "07:05:00", "12")
                + "</t:registros></t:EnviarLoteRequest>";
        String r2 = enviar(lote2);
        assertThat(r2).contains("<insertados>1</insertados>", "<rechazados>2</rechazados>", "<estadoCarga>CON_ERRORES</estadoCarga>")
                .contains("<linea>7</linea><codigo>PARADA_DESCONOCIDA</codigo>", "<linea>8</linea><codigo>CAMPO_VACIO</codigo>");

        // lo que dice la carga cuadra con las tablas
        assertThat(jdbc.queryForObject("SELECT count(*) FROM afluencia WHERE carga_id = ?", Integer.class, idCarga)).isEqualTo(4);
        assertThat(jdbc.queryForMap("SELECT guardados, duplicados, rechazados, procesados, lotes FROM carga_datos WHERE id = ?", idCarga))
                .containsEntry("guardados", 4).containsEntry("duplicados", 1).containsEntry("rechazados", 3).containsEntry("procesados", 8).containsEntry("lotes", 2);

        // ConsultarCarga devuelve estado, totales y errores con su línea
        String c = enviar("<t:ConsultarCargaRequest><t:idCarga>" + idCarga + "</t:idCarga></t:ConsultarCargaRequest>");
        assertThat(c).contains("<estado>CON_ERRORES</estado>", "<insertados>4</insertados>", "<sistema>EPMTPQ-CONTADORES</sistema>", "<linea>6</linea>");

        // y el front principal lo ve por REST, paginado
        mvc.perform(get("/api/v1/cargas/" + idCarga).with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.duplicados").value(1))
                .andExpect(jsonPath("$.data.sistemaExterno").value("EPMTPQ-CONTADORES"));
        mvc.perform(get("/api/v1/cargas/" + idCarga + "/errores").param("tamano", "2").with(user("admin").roles("ADMIN")))
                .andExpect(jsonPath("$.data.total").value(4))
                .andExpect(jsonPath("$.data.contenido.length()").value(2));

        // un lote más sobre una carga cerrada → Fault
        assertThat(enviar(lote2.replace("<t:numeroLote>2", "<t:numeroLote>3"))).contains("<soap:Fault>", "ya está cerrada");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/v1/cargas/" + idCarga).with(user("admin").roles("ADMIN")))
                .andExpect(status().isNoContent());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM afluencia WHERE carga_id = ?", Integer.class, idCarga)).isZero();
    }

    @Test
    void unLoteMalFormadoRespondeSoapFault() throws Exception {
        // sin registros
        mvc.perform(post("/ws/afluencia").contentType("text/xml").content(SOBRE.formatted(
                        "<t:EnviarLoteRequest><t:totalFilas>1</t:totalFilas><t:numeroLote>1</t:numeroLote><t:ultimo>true</t:ultimo><t:registros/></t:EnviarLoteRequest>")))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(containsString("LOTE_INVALIDO")));
        // primer lote sin totalFilas
        mvc.perform(post("/ws/afluencia").contentType("text/xml").content(SOBRE.formatted(
                        "<t:EnviarLoteRequest><t:numeroLote>1</t:numeroLote><t:ultimo>true</t:ultimo><t:registros>"
                                + registro(2, "TR-10", LocalDate.now().minusDays(1) + "T08:00:00", "5") + "</t:registros></t:EnviarLoteRequest>")))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(containsString("totalFilas")));
    }
}
