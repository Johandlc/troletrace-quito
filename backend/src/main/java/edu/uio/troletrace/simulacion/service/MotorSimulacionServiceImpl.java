package edu.uio.troletrace.simulacion.service;

import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import org.springframework.context.ApplicationEventPublisher;
import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.enums.NivelOcupacion;
import edu.uio.troletrace.shared.exception.BusinessException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import edu.uio.troletrace.shared.util.Aleatorio;
import edu.uio.troletrace.simulacion.dto.EjecutarSimulacionRequest;
import edu.uio.troletrace.simulacion.dto.PuntoSerieDto;
import edu.uio.troletrace.simulacion.dto.ResultadoSimulacionDto;
import edu.uio.troletrace.simulacion.dto.ResultadoSimulacionDto.PicoParadaDto;
import edu.uio.troletrace.simulacion.mapper.SimulacionMapper;
import edu.uio.troletrace.simulacion.model.Simulacion;
import edu.uio.troletrace.simulacion.repository.SimulacionRepository;
import edu.uio.troletrace.simulacion.rules.ModeloDemanda;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación del motor de simulación.
 *
 * Reparte los N registros en una grilla uniforme: todas las paradas activas × intervalos entre 05:30 y 23:00
 * del día base (hora de Quito). Para cada celda calcula personas con ModeloDemanda + ruido determinista
 * (misma semilla ⇒ mismos datos). Inserta con JDBC por lotes de 1 000 (10 000 filas en ~1 s) y luego crea
 * alertas para las paradas cuyo pico supera el 95 % de su capacidad.
 */
@Service
public class MotorSimulacionServiceImpl implements MotorSimulacionService {

    public static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    private static final int LOTE = 1000;
    private static final String INSERT = "INSERT INTO afluencia (parada_id, registrado_en, personas_espera, ingresos, salidas, sentido, fuente, simulacion_id, creado_en, actualizado_en) "
            + "VALUES (?, ?, ?, ?, ?, ?, 'SIMULACION', ?, now(), now())";

    private final ParadaRepository paradas;
    private final SimulacionRepository simulaciones;
    private final SimulacionMapper mapper;
    private final JdbcTemplate jdbc;
    private final ActividadService actividad;
    private final ApplicationEventPublisher eventos;

    public MotorSimulacionServiceImpl(ParadaRepository paradas, SimulacionRepository simulaciones, SimulacionMapper mapper,
                                      JdbcTemplate jdbc, ActividadService actividad, ApplicationEventPublisher eventos) {
        this.eventos = eventos;
        this.paradas = paradas;
        this.simulaciones = simulaciones;
        this.mapper = mapper;
        this.jdbc = jdbc;
        this.actividad = actividad;
    }

    @Override
    @Transactional
    public ResultadoSimulacionDto ejecutar(EjecutarSimulacionRequest r) {
        long t0 = System.currentTimeMillis();
        int cantidad = r.cantidad() == null ? 10_000 : r.cantidad();
        long semilla = r.semilla() == null ? 20261202L : r.semilla();
        double lluvia = r.factorLluvia() == null ? 1.0 : r.factorLluvia();
        LocalDate fecha = r.fechaBase() == null ? LocalDate.now(QUITO) : r.fechaBase();
        List<Parada> activas = paradas.findByActivaTrueOrderByOrdenAsc();
        if (activas.isEmpty()) throw new BusinessException("No hay paradas activas para simular");

        if (!Boolean.FALSE.equals(r.reemplazarAnteriores())) {
            // ON DELETE CASCADE borra también la afluencia de las simulaciones anteriores.
            jdbc.update("DELETE FROM alerta WHERE mensaje LIKE '[SIM]%'");
            jdbc.update("DELETE FROM simulacion");
        }

        Simulacion s = new Simulacion();
        s.setNombre(r.nombre() == null || r.nombre().isBlank() ? "Simulación " + cantidad + " registros · " + fecha : r.nombre());
        s.setCantidad(cantidad);
        s.setSemilla(semilla);
        s.setFechaBase(fecha);
        s.setFactorLluvia(lluvia);
        s.setEstado("PENDIENTE");
        s.setRegistrosGenerados(0);
        s = simulaciones.saveAndFlush(s);

        Aleatorio rnd = new Aleatorio(semilla);
        int intervalos = (int) Math.ceil((double) cantidad / activas.size());
        double paso = (double) (ModeloDemanda.FIN_SERVICIO - ModeloDemanda.INICIO_SERVICIO) / intervalos;
        long inicioDia = fecha.atStartOfDay(QUITO).toInstant().toEpochMilli();

        List<Object[]> filas = new ArrayList<>(LOTE);
        Map<Long, PicoParadaDto> picos = new HashMap<>();
        long suma = 0;
        int maximo = 0;
        int generados = 0;
        for (int i = 0; i < intervalos && generados < cantidad; i++) {
            double minuto = ModeloDemanda.INICIO_SERVICIO + i * paso;
            for (Parada p : activas) {
                if (generados >= cantidad) break;
                int personas = ModeloDemanda.personas(p.getCapacidad(), p.getSector(), p.getTipo(), minuto, lluvia, rnd.normal());
                String sentido = ModeloDemanda.sentido(p.getSector(), minuto, rnd.siguiente());
                int ingresos = (int) Math.round(personas * (0.55 + 0.4 * rnd.siguiente()));
                int salidas = (int) Math.round(personas * (0.3 + 0.6 * rnd.siguiente()));
                Timestamp ts = new Timestamp(inicioDia + Math.round(minuto * 60_000));
                filas.add(new Object[]{p.getId(), ts, personas, ingresos, salidas, sentido, s.getId()});
                suma += personas;
                maximo = Math.max(maximo, personas);
                int pct = (int) Math.round(personas * 100.0 / p.getCapacidad());
                PicoParadaDto actual = picos.get(p.getId());
                if (actual == null || pct > actual.ocupacionPct()) {
                    picos.put(p.getId(), new PicoParadaDto(p.getId(), p.getNombre(), personas, pct, hhmm(minuto)));
                }
                generados++;
                if (filas.size() == LOTE) {
                    jdbc.batchUpdate(INSERT, filas);
                    filas.clear();
                }
            }
        }
        if (!filas.isEmpty()) jdbc.batchUpdate(INSERT, filas);

        List<PicoParadaDto> ordenados = picos.values().stream()
                .sorted(Comparator.comparingInt(PicoParadaDto::ocupacionPct).reversed()).toList();
        int alertas = 0;
        for (PicoParadaDto pico : ordenados) {
            if (pico.ocupacionPct() < 95) break;
            String nivel = NivelOcupacion.de(pico.ocupacionPct()) == NivelOcupacion.CRITICA ? "CRITICA" : "ALTA";
            jdbc.update("INSERT INTO alerta (parada_id, nivel, mensaje, ocupacion_pct, atendida, creado_en, actualizado_en) VALUES (?, ?, ?, ?, FALSE, now(), now())",
                    pico.paradaId(), nivel,
                    "[SIM] " + pico.parada() + ": " + pico.personas() + " personas esperando a las " + pico.hora() + " (" + pico.ocupacionPct() + " % de capacidad)",
                    pico.ocupacionPct());
            alertas++;
        }

        s.setRegistrosGenerados(generados);
        s.setEstado("COMPLETADA");
        s.setDuracionMs(System.currentTimeMillis() - t0);
        eventos.publishEvent(new DatosActualizadosEvent("simulacion", null, generados, "SIMULACION"));
        actividad.registrar("Simulación ejecutada: " + generados + " registros de afluencia (" + fecha + ")", "int");
        double promedio = generados == 0 ? 0 : Math.round(suma * 10.0 / generados) / 10.0;
        return new ResultadoSimulacionDto(mapper.toDto(s), alertas, promedio, maximo, ordenados);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PuntoSerieDto> serie(Long simulacionId, int pasoMin) {
        if (!simulaciones.existsById(simulacionId)) throw new ResourceNotFoundException("Simulación", simulacionId);
        int paso = Math.max(5, Math.min(pasoMin, 120));
        return jdbc.query("""
                SELECT (FLOOR(EXTRACT(EPOCH FROM (registrado_en AT TIME ZONE 'America/Guayaquil')::time) / 60 / ?) * ?)::int AS minuto,
                       parada_id, ROUND(AVG(personas_espera))::int AS personas
                FROM afluencia WHERE simulacion_id = ?
                GROUP BY 1, 2 ORDER BY 1, 2
                """, (rs, i) -> new PuntoSerieDto(rs.getInt("minuto"), rs.getLong("parada_id"), rs.getInt("personas")),
                paso, paso, simulacionId);
    }

    private static String hhmm(double minuto) {
        int m = (int) Math.round(minuto);
        return "%02d:%02d".formatted(m / 60, m % 60);
    }
}
