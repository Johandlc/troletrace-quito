package edu.uio.troletrace.estres.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.estres.dto.FinalizarEstresRequest;
import edu.uio.troletrace.estres.dto.PruebaEstresDto;
import edu.uio.troletrace.estres.dto.RegistroEstresRequest;
import edu.uio.troletrace.estres.rules.ReglasAforo;
import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.exception.BusinessException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Implementación de la prueba de estrés.
 * Cada lectura llega en su propia petición HTTP: se valida en memoria (paradas cargadas una vez por prueba,
 * duplicados con un Set concurrente) y se guarda con un único INSERT en autocommit, como un contador real.
 * Así lo que se mide es el camino completo: Tomcat, Spring Security (sesión y CSRF), validación y PostgreSQL.
 * Al finalizar se cuenta con SQL lo que de verdad quedó en la base y se compara con lo que vio el navegador.
 */
@Service
public class EstresServiceImpl implements EstresService {

    /** Estado en memoria de una prueba en curso. */
    private record Activa(int solicitados, Map<Long, Parada> paradas, Set<String> vistos,
                          AtomicInteger atendidas, AtomicLong nanos, AtomicInteger medidas) {
    }

    private static final String SELECT = """
            SELECT c.id, c.solicitados, c.guardados, c.rechazados, c.estado, c.mensaje, c.iniciado_en, c.terminado_en,
                   e.concurrencia, e.peticiones_ok, e.peticiones_fallidas, e.duracion_ms, e.peticiones_por_seg,
                   e.latencia_promedio_ms, e.latencia_p50_ms, e.latencia_p95_ms, e.latencia_p99_ms, e.latencia_max_ms,
                   e.servidor_promedio_ms, e.errores_http, e.verificados_bd, e.dias_cubiertos, e.paradas_cubiertas
            FROM carga_datos c JOIN prueba_estres e ON e.carga_id = c.id
            WHERE c.tipo = 'ESTRES'""";

    private final JdbcTemplate jdbc;
    private final ParadaRepository paradas;
    private final ActividadService actividad;
    private final ApplicationEventPublisher eventos;
    private final Map<Long, Activa> activas = new ConcurrentHashMap<>();

    public EstresServiceImpl(JdbcTemplate jdbc, ParadaRepository paradas, ActividadService actividad, ApplicationEventPublisher eventos) {
        this.jdbc = jdbc;
        this.paradas = paradas;
        this.actividad = actividad;
        this.eventos = eventos;
    }

    @Override
    public synchronized PruebaEstresDto iniciar(int cantidad, int concurrencia, Long usuarioId) {
        if (!CANTIDADES.contains(cantidad)) throw new BusinessException("La prueba de estrés admite 2 000, 5 000 o 10 000 lecturas");
        if (concurrencia < 1 || concurrencia > 100) throw new BusinessException("La concurrencia debe estar entre 1 y 100 peticiones a la vez");
        // una prueba que quedó abierta más de 30 minutos (navegador cerrado) se da por abandonada
        List<Long> abandonadas = jdbc.queryForList("""
                UPDATE carga_datos SET estado = 'FALLIDA', terminado_en = now(), actualizado_en = now(),
                       mensaje = 'Prueba abandonada: el navegador no la terminó'
                WHERE tipo = 'ESTRES' AND estado = 'EN_PROCESO' AND iniciado_en < now() - interval '30 minutes' RETURNING id""", Long.class);
        abandonadas.forEach(activas::remove);
        Long enCurso = jdbc.query("SELECT id FROM carga_datos WHERE tipo = 'ESTRES' AND estado = 'EN_PROCESO' LIMIT 1",
                rs -> rs.next() ? rs.getLong(1) : null);
        if (enCurso != null) throw new BusinessException("Ya hay una prueba de estrés en curso (#" + enCurso + "); espera a que termine");

        Long id = jdbc.queryForObject("""
                INSERT INTO carga_datos (tipo, solicitados, porcentaje_errores, estado, usuario_id, iniciado_en, creado_en, actualizado_en)
                VALUES ('ESTRES', ?, 0, 'EN_PROCESO', ?, now(), now(), now()) RETURNING id""", Long.class, cantidad, usuarioId);
        jdbc.update("INSERT INTO prueba_estres (carga_id, concurrencia) VALUES (?, ?)", id, concurrencia);
        activas.put(id, nueva(cantidad));
        actividad.registrar("Prueba de estrés #" + id + " iniciada: " + cantidad + " lecturas, " + concurrencia + " a la vez", "int");
        return obtener(id);
    }

    @Override
    public Resultado registrar(long pruebaId, RegistroEstresRequest r) {
        long t0 = System.nanoTime();
        Activa a = activa(pruebaId);
        try {
            if (r.fila() < 1 || r.fila() > a.solicitados()) throw new BusinessException("La fila " + r.fila() + " no pertenece a esta prueba");
            if (a.atendidas().incrementAndGet() > a.solicitados()) {
                a.atendidas().decrementAndGet();
                throw new BusinessException("La prueba #" + pruebaId + " ya recibió sus " + a.solicitados() + " lecturas");
            }
            Parada p = a.paradas().get(r.paradaId());
            Instant fecha = Instant.ofEpochMilli(r.registradoEn());
            ReglasAforo.Motivo m;
            if (p == null) m = new ReglasAforo.Motivo("PARADA_DESCONOCIDA", "No existe la parada con id " + r.paradaId());
            else if (!Boolean.TRUE.equals(p.getActiva())) m = new ReglasAforo.Motivo("PARADA_INACTIVA", "La parada " + p.getNombre() + " está fuera de servicio");
            else m = ReglasAforo.validar(p, fecha, Instant.now(), r.personasEspera(), r.ingresos(), r.salidas(), r.sentido());
            // un contador entrega una lectura por parada cada 5 minutos
            if (m == null && !a.vistos().add(p.getId() + "|" + fecha.getEpochSecond() / 300))
                m = new ReglasAforo.Motivo("DUPLICADO", "Ya llegó una lectura de " + p.getNombre() + " para ese intervalo de 5 minutos");

            if (m != null) {
                jdbc.update("INSERT INTO carga_error (carga_id, fila, codigo_parada, parada_id, codigo, mensaje) VALUES (?, ?, ?, ?, ?, ?)",
                        pruebaId, r.fila(), p == null ? null : p.getCodigo(), p == null ? null : p.getId(), m.codigo(), m.mensaje());
                return new Resultado(null, m.codigo(), m.mensaje());
            }
            Long id = jdbc.query("""
                    INSERT INTO afluencia (parada_id, registrado_en, personas_espera, ingresos, salidas, sentido, fuente, carga_id, creado_en, actualizado_en)
                    VALUES (?, ?, ?, ?, ?, ?, 'MODELO', ?, now(), now())
                    ON CONFLICT ON CONSTRAINT uq_afluencia_lectura DO NOTHING RETURNING id""",
                    (rs, i) -> rs.getLong(1), p.getId(), Timestamp.from(fecha), r.personasEspera(), r.ingresos(), r.salidas(), r.sentido(), pruebaId)
                    .stream().findFirst().orElse(null);
            if (id == null) { // ya existía esa lectura (UNIQUE): se informa como duplicado, sin error 500
                ReglasAforo.Motivo dup = new ReglasAforo.Motivo("DUPLICADO", "Ya existe una lectura de " + p.getNombre() + " en esa fecha y hora");
                jdbc.update("INSERT INTO carga_error (carga_id, fila, codigo_parada, parada_id, codigo, mensaje) VALUES (?, ?, ?, ?, ?, ?)",
                        pruebaId, r.fila(), p.getCodigo(), p.getId(), dup.codigo(), dup.mensaje());
                return new Resultado(null, dup.codigo(), dup.mensaje());
            }
            return new Resultado(id, null, null);
        } finally {
            a.nanos().addAndGet(System.nanoTime() - t0);
            a.medidas().incrementAndGet();
        }
    }

    @Override
    public synchronized PruebaEstresDto finalizar(long pruebaId, FinalizarEstresRequest x) {
        PruebaEstresDto actual = obtener(pruebaId);
        if (!"EN_PROCESO".equals(actual.estado())) return actual; // idempotente
        Activa a = activas.remove(pruebaId);

        int verificados = jdbc.queryForObject("SELECT count(*) FROM afluencia WHERE carga_id = ?", Integer.class, pruebaId);
        int rechazados = jdbc.queryForObject("SELECT count(*) FROM carga_error WHERE carga_id = ?", Integer.class, pruebaId);
        Map<String, Object> cobertura = jdbc.queryForMap("""
                SELECT count(DISTINCT (registrado_en AT TIME ZONE 'America/Guayaquil')::date) AS dias, count(DISTINCT parada_id) AS paradas
                FROM afluencia WHERE carga_id = ?""", pruebaId);
        int solicitados = actual.solicitados();
        boolean cancelada = Boolean.TRUE.equals(x.cancelada());
        String estado = verificados == solicitados && rechazados == 0 ? "COMPLETADA" : verificados == 0 ? "FALLIDA" : "CON_ERRORES";

        int ok = valor(x.peticionesOk());
        long duracion = x.duracionMs() == null ? 0 : x.duracionMs();
        Double rps = duracion > 0 ? Math.round(ok * 100_000.0 / duracion) / 100.0 : null;
        Double servidor = a == null || a.medidas().get() == 0 ? null : Math.round(a.nanos().get() / 1_000.0 / a.medidas().get()) / 1_000.0;
        String errores = x.erroresHttp() == null || x.erroresHttp().isEmpty() ? null
                : x.erroresHttp().entrySet().stream().map(e -> e.getKey() + ": " + e.getValue()).collect(Collectors.joining(", "));
        if (errores != null && errores.length() > 300) errores = errores.substring(0, 300);

        String mensaje = (cancelada ? "Detenida a mitad de camino. " : "")
                + verificados + " de " + solicitados + " lecturas guardadas y verificadas en PostgreSQL"
                + (rechazados > 0 ? ", " + rechazados + " rechazadas" : "")
                + (rps != null ? " · " + rps + " peticiones/s" : "")
                + (x.latenciaP95Ms() != null ? " · p95 " + Math.round(x.latenciaP95Ms()) + " ms" : "");
        jdbc.update("""
                UPDATE carga_datos SET procesados = ?, guardados = ?, rechazados = ?, estado = ?, mensaje = ?, terminado_en = now(),
                       duracion_ms = (extract(epoch FROM now() - iniciado_en) * 1000)::bigint, actualizado_en = now()
                WHERE id = ?""", Math.min(solicitados, verificados + rechazados), verificados, rechazados, estado, recortar(mensaje, 500), pruebaId);
        jdbc.update("""
                UPDATE prueba_estres SET peticiones_ok = ?, peticiones_fallidas = ?, duracion_ms = ?, peticiones_por_seg = ?,
                       latencia_promedio_ms = ?, latencia_p50_ms = ?, latencia_p95_ms = ?, latencia_p99_ms = ?, latencia_max_ms = ?,
                       servidor_promedio_ms = ?, errores_http = ?, verificados_bd = ?, dias_cubiertos = ?, paradas_cubiertas = ?
                WHERE carga_id = ?""", ok, valor(x.peticionesFallidas()), duracion, rps, x.latenciaPromedioMs(), x.latenciaP50Ms(),
                x.latenciaP95Ms(), x.latenciaP99Ms(), x.latenciaMaxMs(), servidor, errores, verificados,
                ((Number) cobertura.get("dias")).intValue(), ((Number) cobertura.get("paradas")).intValue(), pruebaId);
        // una alerta por parada que haya llegado a su capacidad, enlazada a la lectura más alta
        jdbc.update("""
                INSERT INTO alerta (parada_id, nivel, mensaje, ocupacion_pct, atendida, afluencia_id, carga_id, creado_en, actualizado_en)
                SELECT DISTINCT ON (a.parada_id) a.parada_id, 'CRITICA',
                       '[Prueba de estrés #' || a.carga_id || '] ' || p.nombre || ': ' || a.personas_espera || ' personas esperando ('
                         || round(a.personas_espera * 100.0 / p.capacidad) || ' % de capacidad)',
                       round(a.personas_espera * 100.0 / p.capacidad), FALSE, a.id, a.carga_id, now(), now()
                FROM afluencia a JOIN parada p ON p.id = a.parada_id
                WHERE a.carga_id = ? AND a.personas_espera * 100.0 / p.capacidad >= 100
                ORDER BY a.parada_id, a.personas_espera DESC""", pruebaId);
        if (verificados > 0) eventos.publishEvent(new DatosActualizadosEvent("afluencia", null, verificados, "MODELO"));
        actividad.registrar("Prueba de estrés #" + pruebaId + ": " + mensaje, "COMPLETADA".equals(estado) ? "ok" : "warn");
        return obtener(pruebaId);
    }

    @Override
    public List<PruebaEstresDto> listar() {
        return jdbc.query(SELECT + " ORDER BY c.iniciado_en DESC LIMIT 50", (rs, i) -> dto(rs, null));
    }

    @Override
    public PruebaEstresDto obtener(long pruebaId) {
        Map<String, Long> porCodigo = new LinkedHashMap<>();
        jdbc.query("SELECT codigo, count(*) FROM carga_error WHERE carga_id = ? GROUP BY codigo ORDER BY count(*) DESC",
                rs -> { porCodigo.put(rs.getString(1), rs.getLong(2)); }, pruebaId);
        List<PruebaEstresDto> r = jdbc.query(SELECT + " AND c.id = ?", (rs, i) -> dto(rs, porCodigo), pruebaId);
        if (r.isEmpty()) throw new ResourceNotFoundException("Prueba de estrés", pruebaId);
        return r.get(0);
    }

    @Override
    public void eliminar(long pruebaId) {
        PruebaEstresDto p = obtener(pruebaId);
        if ("EN_PROCESO".equals(p.estado()) && activas.containsKey(pruebaId))
            throw new BusinessException("La prueba #" + pruebaId + " sigue en curso; espera a que termine o detenla");
        activas.remove(pruebaId);
        jdbc.update("DELETE FROM carga_datos WHERE id = ? AND tipo = 'ESTRES'", pruebaId); // cascada: afluencia, carga_error, alerta, prueba_estres
        eventos.publishEvent(new DatosActualizadosEvent("afluencia", null, 0, "MODELO"));
        actividad.registrar("Prueba de estrés #" + pruebaId + " eliminada con sus " + p.guardados() + " lecturas", "danger");
    }

    /** Estado en memoria; si el servidor se reinició a mitad de una prueba, se reconstruye desde la base. */
    private Activa activa(long pruebaId) {
        Activa a = activas.get(pruebaId);
        if (a != null) return a;
        PruebaEstresDto p = obtener(pruebaId);
        if (!"EN_PROCESO".equals(p.estado())) throw new BusinessException("La prueba #" + pruebaId + " ya terminó");
        return activas.computeIfAbsent(pruebaId, k -> {
            Activa n = nueva(p.solicitados());
            jdbc.query("SELECT parada_id, extract(epoch FROM registrado_en)::bigint / 300 FROM afluencia WHERE carga_id = ?",
                    rs -> { n.vistos().add(rs.getLong(1) + "|" + rs.getLong(2)); }, k);
            Integer ya = jdbc.queryForObject("SELECT (SELECT count(*) FROM afluencia WHERE carga_id = ?) + (SELECT count(*) FROM carga_error WHERE carga_id = ?)",
                    Integer.class, k, k);
            n.atendidas().set(ya == null ? 0 : ya);
            return n;
        });
    }

    private Activa nueva(int solicitados) {
        Map<Long, Parada> porId = paradas.findAll().stream().collect(Collectors.toUnmodifiableMap(Parada::getId, Function.identity()));
        return new Activa(solicitados, porId, ConcurrentHashMap.newKeySet(), new AtomicInteger(), new AtomicLong(), new AtomicInteger());
    }

    private static PruebaEstresDto dto(ResultSet rs, Map<String, Long> porCodigo) throws SQLException {
        return new PruebaEstresDto(rs.getLong("id"), rs.getInt("solicitados"), rs.getInt("guardados"), rs.getInt("rechazados"),
                rs.getString("estado"), rs.getString("mensaje"), millis(rs.getTimestamp("iniciado_en")), millis(rs.getTimestamp("terminado_en")),
                rs.getInt("concurrencia"), entero(rs, "peticiones_ok"), entero(rs, "peticiones_fallidas"),
                rs.getObject("duracion_ms") == null ? null : rs.getLong("duracion_ms"),
                doble(rs, "peticiones_por_seg"), doble(rs, "latencia_promedio_ms"), doble(rs, "latencia_p50_ms"), doble(rs, "latencia_p95_ms"),
                doble(rs, "latencia_p99_ms"), doble(rs, "latencia_max_ms"), doble(rs, "servidor_promedio_ms"), rs.getString("errores_http"),
                entero(rs, "verificados_bd"), entero(rs, "dias_cubiertos"), entero(rs, "paradas_cubiertas"), porCodigo);
    }

    private static Long millis(Timestamp t) {
        return t == null ? null : t.getTime();
    }

    private static Integer entero(ResultSet rs, String c) throws SQLException {
        int v = rs.getInt(c);
        return rs.wasNull() ? null : v;
    }

    private static Double doble(ResultSet rs, String c) throws SQLException {
        BigDecimal v = rs.getBigDecimal(c);
        return v == null ? null : v.doubleValue();
    }

    private static int valor(Integer v) {
        return v == null ? 0 : v;
    }

    private static String recortar(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }
}
