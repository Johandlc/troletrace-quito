package edu.uio.troletrace.carga;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.uio.troletrace.carga.dto.CargaDto;
import edu.uio.troletrace.carga.service.CargaService;
import edu.uio.troletrace.integracion.soap.afluencia.service.SimuladorCargaSoapService;
import edu.uio.troletrace.shared.exception.BusinessException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** Cargas SOAP masivas: lo bueno se guarda en PostgreSQL, lo malo se rechaza con su motivo y los conteos cuadran. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CargaSoapTest {

    @Autowired
    SimuladorCargaSoapService simulador;
    @Autowired
    CargaService cargas;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    MockMvc mvc;

    @Test
    void unaCargaDe2000ConErroresGuardaLoBuenoYExplicaLoMalo() {
        CargaDto c = simulador.ejecutarAhora(2000, 10, null);

        assertThat(c.estado()).isEqualTo("CON_ERRORES");
        assertThat(c.procesados()).isEqualTo(2000);
        assertThat(c.guardados() + c.rechazados()).isEqualTo(2000);
        assertThat(c.rechazados()).isBetween(120, 300); // ~10 %
        // lo que dice la carga coincide con lo que hay en las tablas (unidas por llaves foráneas)
        assertThat(jdbc.queryForObject("SELECT count(*) FROM afluencia WHERE carga_id = ?", Integer.class, c.id())).isEqualTo(c.guardados());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM carga_error WHERE carga_id = ?", Integer.class, c.id())).isEqualTo(c.rechazados());
        assertThat(c.erroresPorCodigo()).containsKeys("PARADA_DESCONOCIDA", "PERSONAS_FUERA_DE_RANGO", "FECHA_FUTURA");
        assertThat(cargas.errores(c.id(), "FECHA_FUTURA", 0, 10).contenido()).allSatisfy(e -> assertThat(e.mensaje()).contains("futuro"));
    }

    @Test
    void sinErroresQuedaCompletadaYBorrarlaBorraSusDatos() {
        CargaDto c = simulador.ejecutarAhora(5000, 0, null);
        assertThat(c.estado()).isEqualTo("COMPLETADA");
        assertThat(c.guardados()).isEqualTo(5000);
        assertThat(c.rechazados()).isZero();

        cargas.eliminar(c.id());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM afluencia WHERE carga_id = ?", Integer.class, c.id())).isZero();
    }

    @Test
    void soloSeAceptanLasCantidadesPrevistas() {
        assertThatThrownBy(() -> simulador.ejecutarAhora(3000, 5, null)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> simulador.ejecutarAhora(2000, 60, null)).isInstanceOf(BusinessException.class);
    }

    @Test
    void unLoteSoapDeTercerosInformaGuardadosYRechazados() throws Exception {
        String sobre = """
                <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="urn:troletrace:afluencia:v1">
                  <soap:Body><t:RegistrarAfluenciaLoteRequest referencia="prueba">
                    <t:registro><t:codigoParada>TR-10</t:codigoParada><t:fechaHora>2026-12-01T07:15:00</t:fechaHora><t:personasEspera>120</t:personasEspera><t:sentido>SN</t:sentido></t:registro>
                    <t:registro><t:codigoParada>TR-99</t:codigoParada><t:fechaHora>2026-12-01T07:16:00</t:fechaHora><t:personasEspera>40</t:personasEspera></t:registro>
                    <t:registro><t:codigoParada>TR-11</t:codigoParada><t:fechaHora>2026-12-01T07:17:00</t:fechaHora><t:personasEspera>-3</t:personasEspera></t:registro>
                  </t:RegistrarAfluenciaLoteRequest></soap:Body></soap:Envelope>""";
        mvc.perform(post("/ws/afluencia").with(httpBasic("admin", "Admin123!")).contentType("text/xml").content(sobre))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("<guardados>1</guardados>")))
                .andExpect(content().string(containsString("<rechazados>2</rechazados>")))
                .andExpect(content().string(containsString("PARADA_DESCONOCIDA")))
                .andExpect(content().string(containsString("PERSONAS_FUERA_DE_RANGO")));
    }
}
