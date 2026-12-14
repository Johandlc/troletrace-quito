package edu.uio.troletrace.integracion.soap;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/** Operaciones sueltas (RegistrarAfluencia, ConsultarParada), WSDL y credencial del sistema externo. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AfluenciaSoapTest {

    static final String CREDENCIAL = "<soap:Header><t:Credencial><t:sistema>EPMTPQ-CONTADORES</t:sistema><t:clave>%s</t:clave></t:Credencial></soap:Header>";
    private static final String SOBRE = """
            <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="urn:troletrace:afluencia:v1">
              %s
              <soap:Body><t:RegistrarAfluenciaRequest>
                <t:codigoParada>%s</t:codigoParada><t:personasEspera>%s</t:personasEspera><t:sentido>SN</t:sentido>
              </t:RegistrarAfluenciaRequest></soap:Body></soap:Envelope>""";

    @Autowired
    MockMvc mvc;

    private static String sobre(String codigo, String personas) {
        return SOBRE.formatted(CREDENCIAL.formatted("Contadores-Test-2026"), codigo, personas);
    }

    @Test
    void publicaElWsdlConLasOperacionesDelSistemaExterno() throws Exception {
        mvc.perform(get("/ws/afluencia").param("wsdl", ""))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("<wsdl:operation name=\"EnviarLote\">")))
                .andExpect(content().string(containsString("<wsdl:operation name=\"ConsultarCarga\">")))
                .andExpect(content().string(containsString("soap:header message=\"tns:CredencialMensaje\"")));
    }

    @Test
    void registraAfluenciaPorSoapYAbreAlerta() throws Exception {
        mvc.perform(post("/ws/afluencia").contentType("text/xml").content(sobre("TR-35", "1200")))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("<nivel>CRITICA</nivel>")))
                .andExpect(content().string(containsString("<alertaGenerada>true</alertaGenerada>")));
    }

    @Test
    void lasMismasReglasQueRestYContratoInvalido() throws Exception {
        mvc.perform(post("/ws/afluencia").contentType("text/xml").content(sobre("TR-99", "10")))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(containsString("PARADA_DESCONOCIDA")));
        mvc.perform(post("/ws/afluencia").contentType("text/xml").content(sobre("TR-01", "-5")))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(containsString("PETICION_INVALIDA")));
    }

    @Test
    void sinCredencialOConClaveIncorrectaRespondeSoapFault() throws Exception {
        mvc.perform(post("/ws/afluencia").contentType("text/xml").content(SOBRE.formatted("", "TR-01", "10")))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(containsString("<faultcode>soap:Client</faultcode>")))
                .andExpect(content().string(containsString("CREDENCIAL_FALTANTE")));
        mvc.perform(post("/ws/afluencia").contentType("text/xml").content(SOBRE.formatted(CREDENCIAL.formatted("clave-equivocada"), "TR-01", "10")))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(containsString("CREDENCIAL_INVALIDA")));
    }
}
