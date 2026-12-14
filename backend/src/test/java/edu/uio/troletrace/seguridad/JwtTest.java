package edu.uio.troletrace.seguridad;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import edu.uio.troletrace.usuario.model.Rol;
import edu.uio.troletrace.usuario.model.UsuarioAutenticado;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

/** Seguridad con JWT: login → token; 401 sin token, con token alterado o vencido; 403 según la matriz de roles. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class JwtTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;

    private String token(String usuario, String clave) throws Exception {
        String r = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + usuario + "\",\"password\":\"" + clave + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tipo").value("Bearer"))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(r, "$.data.token");
    }

    @Test
    void elLoginDevuelveUnJwtDeTresPartesYConElSeEntra() throws Exception {
        String t = token("admin", "Admin123!");
        assertThat(t.split("\\.")).hasSize(3);
        String carga = new String(Base64.getUrlDecoder().decode(t.split("\\.")[1]));
        assertThat(carga).contains("\"sub\":\"admin\"", "\"rol\":\"ADMIN\"").doesNotContain("password");
        mvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + t))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("admin"));
    }

    @Test
    void sinTokenConTokenAlteradoOVencidoResponde401() throws Exception {
        mvc.perform(get("/api/v1/paradas")).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.error").value("NO_AUTENTICADO"));

        // alterado: se cambia el rol de la carga sin poder rehacer la firma
        String t = token("usuario", "Usuario123!");
        String[] p = t.split("\\.");
        String carga = new String(Base64.getUrlDecoder().decode(p[1])).replace("\"USUARIO\"", "\"ADMIN\"");
        String alterado = p[0] + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(carga.getBytes()) + "." + p[2];
        mvc.perform(get("/api/v1/usuarios").header("Authorization", "Bearer " + alterado))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("TOKEN_INVALIDO"));

        // vencido: emitido hace 10 horas con 8 horas de vida
        var viejo = new edu.uio.troletrace.usuario.security.JwtServiceParaPruebas("clave-de-pruebas-jwt-de-32-caracteres-o-mas", 480, json,
                Clock.fixed(Instant.now().minusSeconds(36_000), ZoneOffset.UTC));
        String vencido = viejo.emitir(new UsuarioAutenticado(1L, "admin", "Admin", Rol.ADMIN));
        mvc.perform(get("/api/v1/paradas").header("Authorization", "Bearer " + vencido))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensaje").value("El token venció: vuelve a iniciar sesión"));

        mvc.perform(get("/api/v1/paradas").header("Authorization", "Bearer basura")).andExpect(status().isUnauthorized());
    }

    @Test
    void elRolDecideConLaMatrizDePermisos403() throws Exception {
        String pasajero = token("usuario", "Usuario123!");
        mvc.perform(get("/api/v1/paradas").header("Authorization", "Bearer " + pasajero)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/usuarios").header("Authorization", "Bearer " + pasajero))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("PROHIBIDO"));
        mvc.perform(post("/api/v1/paradas").header("Authorization", "Bearer " + pasajero).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        String admin = token("admin", "Admin123!");
        mvc.perform(get("/api/v1/usuarios").header("Authorization", "Bearer " + admin)).andExpect(status().isOk());
    }

    @Test
    void credencialesIncorrectasResponden401YElRegistroAvisaSiElUsuarioYaExiste() throws Exception {
        mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"admin\",\"password\":\"otra-clave-1\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("CREDENCIALES"));
        mvc.perform(get("/api/v1/auth/disponible").param("username", "admin")).andExpect(jsonPath("$.data.disponible").value(false));
        mvc.perform(get("/api/v1/auth/disponible").param("username", "pasajero.nuevo")).andExpect(jsonPath("$.data.disponible").value(true));
    }
}
