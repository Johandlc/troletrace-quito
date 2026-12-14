package edu.uio.troletrace.reporte.service;

import edu.uio.troletrace.reporte.dto.ReporteAfluenciaDto;
import edu.uio.troletrace.reporte.dto.ReporteAfluenciaDto.FilaFuente;
import edu.uio.troletrace.reporte.dto.ReporteAfluenciaDto.FilaHora;
import edu.uio.troletrace.reporte.dto.ReporteAfluenciaDto.FilaParada;
import edu.uio.troletrace.shared.exception.BusinessException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Agregados de afluencia calculados en PostgreSQL (GROUP BY), no en memoria: así el reporte es rápido
 * aunque haya cientos de miles de registros.
 */
@Service
@Transactional(readOnly = true)
public class ReporteServiceImpl implements ReporteService {

    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    private static final List<String> FUENTES = List.of("MANUAL", "SOAP", "API_EXTERNA", "SIMULACION", "MODELO");

    private final JdbcTemplate jdbc;

    public ReporteServiceImpl(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public ReporteAfluenciaDto afluencia(LocalDate desde, LocalDate hasta, String fuente) {
        if (hasta.isBefore(desde)) throw new BusinessException("La fecha final es anterior a la inicial");
        if (desde.plusDays(370).isBefore(hasta)) throw new BusinessException("El rango máximo es de un año");
        String f = fuente == null || fuente.isBlank() ? null : fuente.toUpperCase();
        if (f != null && !FUENTES.contains(f)) throw new BusinessException("Fuente desconocida: " + fuente);

        Timestamp ini = Timestamp.from(desde.atStartOfDay(QUITO).toInstant());
        Timestamp fin = Timestamp.from(hasta.plusDays(1).atStartOfDay(QUITO).toInstant());
        List<Object> args = new ArrayList<>(List.of(ini, fin));
        String filtroFuente = "";
        if (f != null) { filtroFuente = " AND a.fuente = ?"; args.add(f); }

        List<FilaParada> porParada = jdbc.query("""
                SELECT p.id, p.codigo, p.nombre, p.orden, COUNT(a.id) AS n,
                       COALESCE(AVG(a.personas_espera), 0) AS prom, COALESCE(MAX(a.personas_espera), 0) AS maxi,
                       COALESCE(AVG(a.personas_espera * 100.0 / NULLIF(p.capacidad, 0)), 0) AS ocup,
                       (SELECT COUNT(*) FROM alerta al WHERE al.parada_id = p.id AND al.creado_en >= ? AND al.creado_en < ?) AS alertas
                FROM parada p
                LEFT JOIN afluencia a ON a.parada_id = p.id AND a.registrado_en >= ? AND a.registrado_en < ?""" + filtroFuente + "\n" + """
                GROUP BY p.id, p.codigo, p.nombre, p.orden
                ORDER BY p.orden""",
                (rs, i) -> new FilaParada(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getInt(4), rs.getLong(5),
                        redondear(rs.getDouble(6)), rs.getInt(7), redondear(rs.getDouble(8)), rs.getLong(9)),
                concat(List.of(ini, fin), args).toArray());

        List<FilaHora> porHora = jdbc.query("""
                SELECT EXTRACT(HOUR FROM a.registrado_en AT TIME ZONE 'America/Guayaquil')::int AS h,
                       AVG(a.personas_espera), COUNT(*)
                FROM afluencia a
                WHERE a.registrado_en >= ? AND a.registrado_en < ?""" + filtroFuente + "\n" + """
                GROUP BY h ORDER BY h""",
                (rs, i) -> new FilaHora(rs.getInt(1), redondear(rs.getDouble(2)), rs.getLong(3)), args.toArray());

        List<FilaFuente> porFuente = jdbc.query("""
                SELECT a.fuente, COUNT(*) FROM afluencia a
                WHERE a.registrado_en >= ? AND a.registrado_en < ?""" + filtroFuente + "\n" + """
                GROUP BY a.fuente ORDER BY COUNT(*) DESC""",
                (rs, i) -> new FilaFuente(rs.getString(1), rs.getLong(2)), args.toArray());

        long registros = porFuente.stream().mapToLong(FilaFuente::registros).sum();
        Long alertas = jdbc.queryForObject("SELECT COUNT(*) FROM alerta WHERE creado_en >= ? AND creado_en < ?", Long.class, ini, fin);
        return new ReporteAfluenciaDto(desde.toString(), hasta.toString(), f, registros, alertas == null ? 0 : alertas,
                porParada, porHora, porFuente);
    }

    private static double redondear(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private static List<Object> concat(List<Object> a, List<Object> b) {
        List<Object> r = new ArrayList<>(a);
        r.addAll(b);
        return r;
    }
}
