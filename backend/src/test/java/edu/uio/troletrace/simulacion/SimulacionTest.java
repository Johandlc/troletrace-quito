package edu.uio.troletrace.simulacion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
@WithMockUser(username = "admin", roles = "ADMIN")
class SimulacionTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void generaDiezMilRegistrosEnPostgres() throws Exception {
        mvc.perform(post("/api/v1/simulaciones/ejecutar").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cantidad\":10000,\"semilla\":7}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.simulacion.registrosGenerados").value(10000))
                .andExpect(jsonPath("$.data.simulacion.estado").value("COMPLETADA"));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM afluencia WHERE fuente = 'SIMULACION'", Long.class)).isEqualTo(10000L);

        mvc.perform(get("/api/v1/movilidad/estado").param("minuto", "450"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.paradas.length()").value(35))
                .andExpect(jsonPath("$.data.destino").value("El Labrador"));

        mvc.perform(get("/api/v1/movilidad/recomendacion").param("origenId", "28").param("minuto", "450"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mejor.parada.nombre").exists())
                .andExpect(jsonPath("$.data.alternativas.length()").value(org.hamcrest.Matchers.greaterThan(1)));
    }
}
