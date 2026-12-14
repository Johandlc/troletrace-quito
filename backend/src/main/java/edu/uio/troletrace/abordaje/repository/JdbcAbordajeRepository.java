package edu.uio.troletrace.abordaje.repository;

import edu.uio.troletrace.abordaje.dto.AbordajeDto;
import edu.uio.troletrace.abordaje.dto.AbordajeRequest;
import edu.uio.troletrace.shared.exception.ConflictoException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import edu.uio.troletrace.shared.response.Pagina;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import javax.sql.DataSource;
import org.springframework.stereotype.Repository;

/**
 * Abordaje con JDBC y transacción manual (como VentaController + JdbcVentaRepository del CRM).
 *
 * Una sola transacción toca 4 tablas:
 *   1. SELECT … FOR UPDATE de la unidad (nadie más la modifica hasta el commit) y su tarifa (ruta)
 *   2. UPDATE unidad: descuento atómico de la ocupación (WHERE ocupacion - bajan + suben <= capacidad)
 *   3. INSERT afluencia: personas que quedan esperando, ingresos y salidas
 *   4. INSERT abordaje: el registro de la operación con lo cobrado (suben × tarifa, NUMERIC(10,2))
 *   5. INSERT alerta si la parada quedó llena
 * Si cualquier paso falla se hace rollback(): no queda la unidad actualizada sin su abordaje ni al revés.
 * PreparedStatement en todo: los valores nunca se pegan al SQL (evita inyección SQL).
 */
@Repository
public class JdbcAbordajeRepository implements AbordajeRepository {

    private static final String SELECT = """
            SELECT a.id, a.unidad_id, u.codigo AS unidad, a.parada_id, p.nombre AS parada, a.afluencia_id, a.usuario_id,
                   a.suben, a.bajan, a.quedan_esperando, a.ocupacion_antes, a.ocupacion_despues, u.capacidad,
                   a.tarifa_cobrada, a.sentido, a.registrado_en,
                   EXISTS (SELECT 1 FROM alerta al WHERE al.afluencia_id = a.afluencia_id) AS alerta
            FROM abordaje a JOIN unidad u ON u.id = a.unidad_id JOIN parada p ON p.id = a.parada_id
            """;

    private final DataSource dataSource;

    public JdbcAbordajeRepository(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public AbordajeDto registrar(AbordajeRequest r, Long usuarioId) {
        try (Connection cn = dataSource.getConnection()) {
            boolean autoCommitPrevio = cn.getAutoCommit();
            cn.setAutoCommit(false); // desde aquí nada se guarda hasta commit()
            try {
                long id = ejecutar(cn, r, usuarioId);
                cn.commit();
                return buscar(cn, id).orElseThrow();
            } catch (SQLException | RuntimeException e) {
                cn.rollback(); // todo o nada
                throw e;
            } finally {
                cn.setAutoCommit(autoCommitPrevio); // la conexión vuelve al pool como estaba
            }
        } catch (SQLException e) {
            // 23xxx = violación de integridad (CHECK, UNIQUE, FK): regla violada → 409
            if (e.getSQLState() != null && e.getSQLState().startsWith("23"))
                throw new ConflictoException("La base de datos rechazó el abordaje: " + e.getMessage());
            throw new IllegalStateException("No se pudo registrar el abordaje", e);
        }
    }

    private long ejecutar(Connection cn, AbordajeRequest r, Long usuarioId) throws SQLException {
        // 1) bloquear la unidad y leer su tarifa
        int ocupacion, capacidad;
        String estado, codigo;
        BigDecimal tarifa;
        try (PreparedStatement ps = cn.prepareStatement("""
                SELECT u.ocupacion, u.capacidad, u.estado, u.codigo, COALESCE(r.tarifa, 0.35) AS tarifa
                FROM unidad u LEFT JOIN ruta r ON r.id = u.ruta_id WHERE u.id = ? FOR UPDATE OF u""")) {
            ps.setLong(1, r.unidadId());
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) throw new ResourceNotFoundException("Unidad", r.unidadId());
                ocupacion = rs.getInt(1);
                capacidad = rs.getInt(2);
                estado = rs.getString(3);
                codigo = rs.getString(4);
                tarifa = rs.getBigDecimal(5);
            }
        }
        if (!"OPERATIVA".equals(estado)) throw new ConflictoException("La unidad " + codigo + " está " + estado.toLowerCase().replace('_', ' ') + ": no puede recoger pasajeros");

        String paradaNombre;
        int capacidadParada;
        try (PreparedStatement ps = cn.prepareStatement("SELECT nombre, capacidad, activa FROM parada WHERE id = ?")) {
            ps.setLong(1, r.paradaId());
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) throw new ResourceNotFoundException("Parada", r.paradaId());
                if (!rs.getBoolean(3)) throw new ConflictoException("La parada " + rs.getString(1) + " está fuera de servicio");
                paradaNombre = rs.getString(1);
                capacidadParada = rs.getInt(2);
            }
        }

        // 2) descuento atómico: la condición va en el WHERE, así dos abordajes a la vez no pueden pasarse de la capacidad
        try (PreparedStatement ps = cn.prepareStatement("""
                UPDATE unidad SET ocupacion = ocupacion - ? + ?, parada_actual_id = ?, actualizado_en = now()
                WHERE id = ? AND ocupacion - ? >= 0 AND ocupacion - ? + ? <= capacidad""")) {
            ps.setInt(1, r.bajan());
            ps.setInt(2, r.suben());
            ps.setLong(3, r.paradaId());
            ps.setLong(4, r.unidadId());
            ps.setInt(5, r.bajan());
            ps.setInt(6, r.bajan());
            ps.setInt(7, r.suben());
            if (ps.executeUpdate() == 0) {
                if (r.bajan() > ocupacion) throw new ConflictoException("En la unidad " + codigo + " van " + ocupacion + " personas: no pueden bajar " + r.bajan());
                throw new ConflictoException("La unidad " + codigo + " no tiene cupo: lleva " + ocupacion + " de " + capacidad
                        + " y sólo caben " + (capacidad - ocupacion + r.bajan()) + " más");
            }
        }
        int despues = ocupacion - r.bajan() + r.suben();

        // 3) afluencia de la parada después del paso de la unidad
        long afluenciaId;
        try (PreparedStatement ps = cn.prepareStatement("""
                INSERT INTO afluencia (parada_id, registrado_en, personas_espera, ingresos, salidas, sentido, fuente, creado_en, actualizado_en)
                VALUES (?, now(), ?, ?, ?, ?, 'MANUAL', now(), now()) RETURNING id""")) {
            ps.setLong(1, r.paradaId());
            ps.setInt(2, r.quedanEsperando());
            ps.setInt(3, r.suben());
            ps.setInt(4, r.bajan());
            ps.setString(5, r.sentido());
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                afluenciaId = rs.getLong(1);
            }
        }

        // 4) el abordaje, con lo cobrado en NUMERIC(10,2)
        long id;
        try (PreparedStatement ps = cn.prepareStatement("""
                INSERT INTO abordaje (unidad_id, parada_id, afluencia_id, usuario_id, suben, bajan, quedan_esperando,
                                      ocupacion_antes, ocupacion_despues, tarifa_cobrada, sentido)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id""")) {
            ps.setLong(1, r.unidadId());
            ps.setLong(2, r.paradaId());
            ps.setLong(3, afluenciaId);
            ps.setObject(4, usuarioId);
            ps.setInt(5, r.suben());
            ps.setInt(6, r.bajan());
            ps.setInt(7, r.quedanEsperando());
            ps.setInt(8, ocupacion);
            ps.setInt(9, despues);
            ps.setBigDecimal(10, tarifa.multiply(BigDecimal.valueOf(r.suben())));
            ps.setString(11, r.sentido());
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                id = rs.getLong(1);
            }
        }

        // 5) si la parada quedó llena, alerta enlazada a la lectura
        long pct = Math.round(r.quedanEsperando() * 100.0 / capacidadParada);
        if (pct >= 100) {
            try (PreparedStatement ps = cn.prepareStatement("""
                    INSERT INTO alerta (parada_id, nivel, mensaje, ocupacion_pct, atendida, afluencia_id, creado_en, actualizado_en)
                    VALUES (?, 'CRITICA', ?, ?, FALSE, ?, now(), now())""")) {
                ps.setLong(1, r.paradaId());
                ps.setString(2, "[Abordaje " + codigo + "] " + paradaNombre + ": quedaron " + r.quedanEsperando() + " personas (" + pct + " % de capacidad)");
                ps.setInt(3, (int) pct);
                ps.setLong(4, afluenciaId);
                ps.executeUpdate();
            }
        }
        return id;
    }

    @Override
    public Pagina<AbordajeDto> listar(Long unidadId, int pagina, int tamano) {
        int p = Math.max(0, pagina), t = Math.min(200, Math.max(1, tamano));
        try (Connection cn = dataSource.getConnection()) {
            long total;
            try (PreparedStatement ps = cn.prepareStatement("SELECT count(*) FROM abordaje WHERE (?::bigint IS NULL OR unidad_id = ?)")) {
                ps.setObject(1, unidadId);
                ps.setObject(2, unidadId);
                try (ResultSet rs = ps.executeQuery()) {
                    rs.next();
                    total = rs.getLong(1);
                }
            }
            List<AbordajeDto> l = new ArrayList<>();
            try (PreparedStatement ps = cn.prepareStatement(SELECT + " WHERE (?::bigint IS NULL OR a.unidad_id = ?) ORDER BY a.registrado_en DESC, a.id DESC LIMIT ? OFFSET ?")) {
                ps.setObject(1, unidadId);
                ps.setObject(2, unidadId);
                ps.setInt(3, t);
                ps.setLong(4, (long) p * t);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) l.add(fila(rs));
                }
            }
            return new Pagina<>(l, total, p, t);
        } catch (SQLException e) {
            throw new IllegalStateException("No se pudo listar los abordajes", e);
        }
    }

    @Override
    public Optional<AbordajeDto> buscar(long id) {
        try (Connection cn = dataSource.getConnection()) {
            return buscar(cn, id);
        } catch (SQLException e) {
            throw new IllegalStateException("No se pudo leer el abordaje", e);
        }
    }

    private Optional<AbordajeDto> buscar(Connection cn, long id) throws SQLException {
        try (PreparedStatement ps = cn.prepareStatement(SELECT + " WHERE a.id = ?")) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(fila(rs)) : Optional.empty();
            }
        }
    }

    private static AbordajeDto fila(ResultSet rs) throws SQLException {
        long usuario = rs.getLong("usuario_id");
        Long usuarioId = rs.wasNull() ? null : usuario;
        long af = rs.getLong("afluencia_id");
        Long afluenciaId = rs.wasNull() ? null : af;
        return new AbordajeDto(rs.getLong("id"), rs.getLong("unidad_id"), rs.getString("unidad"), rs.getLong("parada_id"), rs.getString("parada"),
                afluenciaId, usuarioId, rs.getInt("suben"), rs.getInt("bajan"), rs.getInt("quedan_esperando"),
                rs.getInt("ocupacion_antes"), rs.getInt("ocupacion_despues"), rs.getInt("capacidad"), rs.getBigDecimal("tarifa_cobrada"),
                rs.getString("sentido"), rs.getBoolean("alerta"), rs.getTimestamp("registrado_en").getTime());
    }
}
