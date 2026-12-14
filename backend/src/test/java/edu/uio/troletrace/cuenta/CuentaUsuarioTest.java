package edu.uio.troletrace.cuenta;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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

/** Registro de pasajeros, favoritas y avisos guardados en PostgreSQL, y reportes sólo para el administrador. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CuentaUsuarioTest {

    @Autowired
    MockMvc mvc;

    @Test
    void unPasajeroSeRegistraConRolUsuario() throws Exception {
        String cuerpo = """
                {"username":"maria.q","nombre":"María Quishpe","correo":"maria@example.com","password":"Trole2026"}""";
        mvc.perform(post("/api/v1/auth/registro").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.sesion.rol").value("USUARIO"))
                .andExpect(jsonPath("$.data.token").isNotEmpty());
        // el mismo nombre de usuario no se puede repetir
        mvc.perform(post("/api/v1/auth/registro").with(csrf()).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isConflict());
        // contraseña débil
        mvc.perform(post("/api/v1/auth/registro").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"pedro\",\"nombre\":\"Pedro\",\"password\":\"corta\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void lasFavoritasSonDeCadaUsuario() throws Exception {
        var pasajera = user("usuario").roles("USUARIO");
        mvc.perform(post("/api/v1/favoritas/mias").with(pasajera).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paradaId\":3}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.paradaId").value(3));
        mvc.perform(get("/api/v1/favoritas/mias").with(pasajera))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));
        // el listado completo (de todos los usuarios) es del administrador
        mvc.perform(get("/api/v1/favoritas").with(pasajera)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/favoritas").with(user("admin").roles("ADMIN"))).andExpect(status().isOk());
        mvc.perform(delete("/api/v1/favoritas/mias/3").with(pasajera).with(csrf())).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/favoritas/mias").with(pasajera)).andExpect(jsonPath("$.data.length()").value(0));
    }

    @Test
    void unAvisoNecesitaUnaFranjaCoherente() throws Exception {
        var pasajera = user("usuario").roles("USUARIO");
        mvc.perform(post("/api/v1/avisos/mios").with(pasajera).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paradaId\":3,\"umbralPct\":40,\"horaDesde\":\"09:00\",\"horaHasta\":\"07:00\"}"))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/v1/avisos/mios").with(pasajera).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"paradaId\":3,\"umbralPct\":40,\"horaDesde\":\"06:30\",\"horaHasta\":\"08:30\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.activo").value(true));
    }

    @Test
    void losReportesSonSoloDelAdministrador() throws Exception {
        mvc.perform(get("/api/v1/reportes/afluencia").param("desde", "2026-12-01").param("hasta", "2026-12-05")
                        .with(user("usuario").roles("USUARIO")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/reportes/afluencia").param("desde", "2026-12-01").param("hasta", "2026-12-05")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.porParada.length()").value(35));
        // con filtro de fuente
        mvc.perform(get("/api/v1/reportes/afluencia").param("desde", "2026-12-01").param("hasta", "2026-12-05").param("fuente", "MANUAL")
                        .with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fuente").value("MANUAL"));
    }
}
