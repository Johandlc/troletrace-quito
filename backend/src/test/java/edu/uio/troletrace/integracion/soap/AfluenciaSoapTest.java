package edu.uio.troletrace.integracion.soap;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AfluenciaSoapTest {

    private static final String SOBRE = """
            <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="urn:troletrace:afluencia:v1">
              <soap:Body><t:RegistrarAfluenciaRequest>
                <t:codigoParada>%s</t:codigoParada><t:personasEspera>%s</t:personasEspera><t:sentido>SN</t:sentido>
              </t:RegistrarAfluenciaRequest></soap:Body></soap:Envelope>""";

    @Autowired
    MockMvc mvc;

    @Test
    void publicaElWsdl() throws Exception {
        mvc.perform(get("/ws/afluencia").param("wsdl", ""))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("RegistrarAfluencia")));
    }

    @Test
    void registraAfluenciaPorSoapYAbreAlerta() throws Exception {
        mvc.perform(post("/ws/afluencia").with(httpBasic("admin", "Admin123!")).contentType("text/xml")
                        .content(SOBRE.formatted("TR-35", "1200")))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("<nivel>CRITICA</nivel>")))
                .andExpect(content().string(containsString("<alertaGenerada>true</alertaGenerada>")));
    }

    @Test
    void faultParaParadaDesconocidaYContratoInvalido() throws Exception {
        mvc.perform(post("/ws/afluencia").with(httpBasic("admin", "Admin123!")).contentType("text/xml")
                        .content(SOBRE.formatted("TR-99", "10")))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(containsString("PARADA_DESCONOCIDA")));
        mvc.perform(post("/ws/afluencia").with(httpBasic("admin", "Admin123!")).contentType("text/xml")
                        .content(SOBRE.formatted("TR-01", "-5")))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(containsString("PETICION_INVALIDA")));
    }

    @Test
    void sinCredencialesNoSePuedeEscribir() throws Exception {
        mvc.perform(post("/ws/afluencia").contentType("text/xml").content(SOBRE.formatted("TR-01", "10")))
                .andExpect(status().isUnauthorized());
    }
}
