package edu.uio.troletrace.estres;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.uio.troletrace.estres.dto.FinalizarEstresRequest;
import edu.uio.troletrace.estres.dto.PruebaEstresDto;
import edu.uio.troletrace.estres.dto.RegistroEstresRequest;
import edu.uio.troletrace.estres.rules.ReglasAforo;
import edu.uio.troletrace.estres.service.EstresService;
import edu.uio.troletrace.shared.exception.BusinessException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Prueba de estrés con datos válidos: lecturas que cumplen las reglas se guardan aunque lleguen muchas a la vez,
 * las que no cumplen se rechazan con su motivo, y al finalizar lo contado en PostgreSQL cuadra.
 * Sin @Transactional: las lecturas llegan desde varios hilos y cada una se confirma sola, como en producción.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EstresTest {

    @Autowired
    EstresService estres;
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    MockMvc mvc;

    private final List<Long> creadas = new ArrayList<>();

    @AfterEach
    void limpiar() {
        for (Long id : creadas) {
            try { estres.finalizar(id, metricas(0, false)); } catch (RuntimeException ignored) { }
            try { estres.eliminar(id); } catch (RuntimeException ignored) { }
        }
    }

    /** Lecturas válidas: ayer, cada 5 minutos entre 07:00 y 19:55 (horario válido cualquier día), en cada parada activa. */
    private List<RegistroEstresRequest> validas(int n) {
        List<long[]> paradas = jdbc.query("SELECT id, capacidad FROM parada WHERE activa ORDER BY orden", (rs, i) -> new long[]{rs.getLong(1), rs.getLong(2)});
        LocalDate ayer = LocalDate.now(ReglasAforo.QUITO).minusDays(1);
        List<RegistroEstresRequest> r = new ArrayList<>();
        for (int k = 0; r.size() < n; k++) {
            long[] p = paradas.get(k % paradas.size());
            ZonedDateTime t = ayer.atTime(LocalTime.of(7, 0)).plusMinutes(5L * (k / paradas.size())).atZone(ReglasAforo.QUITO);
            int personas = (int) (p[1] / 10 + k % 17);
            r.add(new RegistroEstresRequest(r.size() + 1, p[0], t.toInstant().toEpochMilli(), personas, personas / 2 + 3, personas / 3, k % 2 == 0 ? "SN" : "NS"));
        }
        return r;
    }

    private static FinalizarEstresRequest metricas(int ok, boolean cancelada) {
        return new FinalizarEstresRequest(ok, 0, 1000L, 4.0, 3.0, 9.0, 12.0, 20.0, Map.of(), cancelada);
    }

    @Test
    void dosMilLecturasValidasEnviadasDesdeOchoHilosQuedanTodasEnLaBase() throws Exception {
        PruebaEstresDto p = estres.iniciar(2000, 8, null);
        creadas.add(p.id());
        List<RegistroEstresRequest> lecturas = validas(2000);

        ExecutorService hilos = Executors.newFixedThreadPool(8);
        List<Future<EstresService.Resultado>> r = new ArrayList<>();
        for (RegistroEstresRequest x : lecturas) r.add(hilos.submit(() -> estres.registrar(p.id(), x)));
        int guardadas = 0;
        for (Future<EstresService.Resultado> f : r) if (f.get().guardado()) guardadas++;
        hilos.shutdown();

        assertThat(guardadas).isEqualTo(2000);
        PruebaEstresDto fin = estres.finalizar(p.id(), metricas(2000, false));
        assertThat(fin.estado()).isEqualTo("COMPLETADA");
        assertThat(fin.verificadosBd()).isEqualTo(2000);
        assertThat(fin.guardados()).isEqualTo(2000);
        assertThat(fin.rechazados()).isZero();
        assertThat(fin.paradasCubiertas()).isEqualTo(jdbc.queryForObject("SELECT count(*) FROM parada WHERE activa", Integer.class));
        assertThat(fin.peticionesPorSeg()).isEqualTo(2000.0);
        assertThat(fin.servidorPromedioMs()).isNotNull();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM afluencia WHERE carga_id = ? AND fuente = 'MODELO'", Integer.class, p.id())).isEqualTo(2000);

        // borrar la prueba borra sus lecturas (cascada)
        estres.eliminar(p.id());
        creadas.clear();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM afluencia WHERE carga_id = ?", Integer.class, p.id())).isZero();
    }

    @Test
    void unaLecturaQueNoCumpleSeRechazaConSuMotivo() {
        PruebaEstresDto p = estres.iniciar(2000, 4, null);
        creadas.add(p.id());
        RegistroEstresRequest buena = validas(1).get(0);
        long noche = LocalDate.now(ReglasAforo.QUITO).minusDays(1).atTime(2, 30).atZone(ReglasAforo.QUITO).toInstant().toEpochMilli();

        assertThat(estres.registrar(p.id(), buena).guardado()).isTrue();
        assertThat(estres.registrar(p.id(), conFila(buena, 2)).codigo()).isEqualTo("DUPLICADO");
        assertThat(estres.registrar(p.id(), new RegistroEstresRequest(3, buena.paradaId(), noche, 10, 5, 5, "SN")).codigo()).isEqualTo("FUERA_DE_HORARIO");
        assertThat(estres.registrar(p.id(), new RegistroEstresRequest(4, buena.paradaId(), Instant.now().plusSeconds(7200).toEpochMilli(), 10, 5, 5, "SN")).codigo()).isEqualTo("FECHA_FUTURA");
        assertThat(estres.registrar(p.id(), new RegistroEstresRequest(5, 99_999L, buena.registradoEn(), 10, 5, 5, "SN")).codigo()).isEqualTo("PARADA_DESCONOCIDA");
        assertThat(estres.registrar(p.id(), new RegistroEstresRequest(6, buena.paradaId(), buena.registradoEn() + 600_000, 4999, 5, 5, "SN")).codigo()).isEqualTo("PERSONAS_FUERA_DE_RANGO");

        PruebaEstresDto fin = estres.finalizar(p.id(), metricas(1, true));
        assertThat(fin.estado()).isEqualTo("CON_ERRORES");
        assertThat(fin.guardados()).isEqualTo(1);
        assertThat(fin.rechazados()).isEqualTo(5);
        assertThat(fin.rechazosPorCodigo()).containsKeys("DUPLICADO", "FUERA_DE_HORARIO", "FECHA_FUTURA", "PARADA_DESCONOCIDA", "PERSONAS_FUERA_DE_RANGO");
        assertThat(fin.mensaje()).startsWith("Detenida");
    }

    @Test
    void soloUnaPruebaALaVezYSoloLasCantidadesPrevistas() {
        assertThatThrownBy(() -> estres.iniciar(3000, 10, null)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> estres.iniciar(2000, 500, null)).isInstanceOf(BusinessException.class);
        PruebaEstresDto p = estres.iniciar(5000, 10, null);
        creadas.add(p.id());
        assertThatThrownBy(() -> estres.iniciar(2000, 10, null)).isInstanceOf(BusinessException.class).hasMessageContaining("en curso");
    }

    @Test
    void porHttpUnaLecturaValidaDa201YUnaInvalidaDa422ConElCodigo() throws Exception {
        PruebaEstresDto p = estres.iniciar(2000, 2, null);
        creadas.add(p.id());
        RegistroEstresRequest b = validas(1).get(0);
        String json = "{\"fila\":1,\"paradaId\":%d,\"registradoEn\":%d,\"personasEspera\":40,\"ingresos\":12,\"salidas\":8,\"sentido\":\"SN\"}";
        mvc.perform(post("/api/v1/pruebas-estres/" + p.id() + "/registros").with(httpBasic("admin", "Admin123!")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json.formatted(b.paradaId(), b.registradoEn())))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/v1/pruebas-estres/" + p.id() + "/registros").with(httpBasic("admin", "Admin123!")).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json.formatted(b.paradaId(), b.registradoEn())))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.data.codigo").value("DUPLICADO"));
    }

    private static RegistroEstresRequest conFila(RegistroEstresRequest r, int fila) {
        return new RegistroEstresRequest(fila, r.paradaId(), r.registradoEn(), r.personasEspera(), r.ingresos(), r.salidas(), r.sentido());
    }
}
