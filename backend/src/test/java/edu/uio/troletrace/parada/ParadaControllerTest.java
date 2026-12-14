package edu.uio.troletrace.parada;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ParadaControllerTest {

    @Autowired
    MockMvc mvc;

    @Test
    void elUsuarioVeLas35ParadasPeroNoLosDatosDelAdministrador() throws Exception {
        // Sin sesión no se ve nada.
        mvc.perform(get("/api/v1/paradas")).andExpect(status().isUnauthorized());
        // USUARIO: sólo lo que necesita un pasajero.
        mvc.perform(get("/api/v1/afluencias").with(user("pasajera").roles("USUARIO"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/alertas").with(user("pasajera").roles("USUARIO"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/usuarios").with(user("pasajera").roles("USUARIO"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/movilidad/estado").with(user("pasajera").roles("USUARIO"))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/paradas").with(user("pasajera").roles("USUARIO")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(35))
                .andExpect(jsonPath("$.data[0].nombre").value("El Labrador"));
    }

    @Test
    void crudCompletoYValidaciones() throws Exception {
        String json = "{\"codigo\":\"TR-90\",\"nombre\":\"Parada de prueba\",\"tipo\":\"PARADA\",\"orden\":90,"
                + "\"latitud\":-0.2,\"longitud\":-78.5,\"capacidad\":200,\"sector\":\"CENTRO\"}";
        mvc.perform(post("/api/v1/paradas").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", org.hamcrest.Matchers.matchesPattern(".*/api/v1/paradas/\\d+")))
                .andExpect(jsonPath("$.data.activa").value(true));
        // Código repetido → 409
        mvc.perform(post("/api/v1/paradas").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isConflict());
        // Datos inválidos → 400 con el campo
        mvc.perform(post("/api/v1/paradas").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"codigo\":\"\",\"tipo\":\"AEROPUERTO\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDACION"))
                .andExpect(jsonPath("$.campos.tipo").exists());
        // USUARIO no puede escribir → 403
        mvc.perform(patch("/api/v1/paradas/1").with(user("pasajera").roles("USUARIO")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"capacidad\":1000}"))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/v1/paradas/1").with(user("admin").roles("ADMIN")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"capacidad\":1000}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.capacidad").value(1000))
                .andExpect(jsonPath("$.data.nombre").value("El Labrador"));
        mvc.perform(delete("/api/v1/paradas/999999").with(user("admin").roles("ADMIN")).with(csrf()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("NO_EXISTE"));
    }
}
