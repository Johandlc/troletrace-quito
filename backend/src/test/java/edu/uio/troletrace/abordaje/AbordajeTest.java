package edu.uio.troletrace.abordaje;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.uio.troletrace.abordaje.dto.AbordajeRequest;
import edu.uio.troletrace.abordaje.repository.AbordajeRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * La operación transaccional: una unidad recoge pasajeros. Todo o nada:
 * si falla cualquier paso, ni la unidad, ni la afluencia, ni el abordaje quedan a medias.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AbordajeTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    AbordajeRepository repositorio;

    long unidad;

    @BeforeEach
    void unidadVacia() {
        unidad = jdbc.queryForObject("SELECT id FROM unidad WHERE estado = 'OPERATIVA' ORDER BY id LIMIT 1", Long.class);
        jdbc.update("UPDATE unidad SET ocupacion = 0, capacidad = 180 WHERE id = ?", unidad);
    }

    private int ocupacion() {
        return jdbc.queryForObject("SELECT ocupacion FROM unidad WHERE id = ?", Integer.class, unidad);
    }

    private int filas(String tabla) {
        return jdbc.queryForObject("SELECT count(*) FROM " + tabla, Integer.class);
    }

    @Test
    void unAbordajeValidoTocaLasCuatroTablasYCobraEnNumeric() throws Exception {
        mvc.perform(post("/api/v1/abordajes").with(user("admin").roles("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"unidadId\":" + unidad + ",\"paradaId\":10,\"suben\":40,\"bajan\":0,\"quedanEsperando\":12,\"sentido\":\"SN\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.data.ocupacionDespues").value(40))
                .andExpect(jsonPath("$.data.tarifaCobrada").value(14.00));
        assertThat(ocupacion()).isEqualTo(40);
        assertThat(jdbc.queryForObject("SELECT parada_actual_id FROM unidad WHERE id = ?", Long.class, unidad)).isEqualTo(10L);
        mvc.perform(get("/api/v1/abordajes").param("unidadId", String.valueOf(unidad)).with(user("admin").roles("ADMIN")))
                .andExpect(header().string("X-Total-Count", "1"));
    }

    @Test
    void sinCupoResponde409YNoCambiaNada() throws Exception {
        jdbc.update("UPDATE unidad SET ocupacion = 170 WHERE id = ?", unidad);
        int abordajes = filas("abordaje"), afluencias = filas("afluencia");
        mvc.perform(post("/api/v1/abordajes").with(user("admin").roles("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"unidadId\":" + unidad + ",\"paradaId\":10,\"suben\":30,\"bajan\":5,\"quedanEsperando\":60,\"sentido\":\"SN\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensaje").value(org.hamcrest.Matchers.containsString("no tiene cupo")));
        assertThat(ocupacion()).isEqualTo(170);
        assertThat(filas("abordaje")).isEqualTo(abordajes);
        assertThat(filas("afluencia")).isEqualTo(afluencias);
    }

    @Test
    void siFallaUnPasoDespuesDeActualizarLaUnidadSeHaceRollback() {
        // sentido "XX" pasa por alto la validación del DTO (llamamos al repositorio directo) y lo rechaza el CHECK de
        // afluencia en el paso 3, DESPUÉS de haber actualizado la unidad en el paso 2: el rollback deshace todo.
        int abordajes = filas("abordaje");
        assertThatThrownBy(() -> repositorio.registrar(new AbordajeRequest(unidad, 10L, 20, 0, 5, "XX"), null))
                .isInstanceOf(edu.uio.troletrace.shared.exception.ConflictoException.class);
        assertThat(ocupacion()).isZero();
        assertThat(filas("abordaje")).isEqualTo(abordajes);
    }

    @Test
    void datosInvalidosResponden400ConElErrorEnElCampoYValidacionCruzada() throws Exception {
        mvc.perform(post("/api/v1/abordajes").with(user("admin").roles("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"unidadId\":" + unidad + ",\"paradaId\":10,\"suben\":-1,\"bajan\":0,\"quedanEsperando\":0,\"sentido\":\"SN\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.suben").value("No puede ser negativo"));
        mvc.perform(post("/api/v1/abordajes").with(user("admin").roles("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"unidadId\":" + unidad + ",\"paradaId\":10,\"suben\":0,\"bajan\":0,\"quedanEsperando\":3,\"sentido\":\"SN\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.hayMovimiento").exists());
        // una ruta que termina antes de empezar (validación cruzada en RutaDto)
        mvc.perform(post("/api/v1/rutas").with(user("admin").roles("ADMIN")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"codigo\":\"X9\",\"nombre\":\"Prueba\",\"paradaOrigenId\":1,\"paradaDestinoId\":2,\"frecuenciaMin\":5,\"horaInicio\":\"22:00\",\"horaFin\":\"06:00\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.horarioValido").value("La hora de fin debe ser posterior a la de inicio"));
    }
}
