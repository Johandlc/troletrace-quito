package edu.uio.troletrace.movilidad.service;

import org.springframework.beans.factory.annotation.Value;
import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import edu.uio.troletrace.shared.cache.CacheBreve;
import org.springframework.context.event.EventListener;
import edu.uio.troletrace.alerta.repository.AlertaRepository;
import edu.uio.troletrace.clima.model.LecturaClima;
import edu.uio.troletrace.clima.repository.LecturaClimaRepository;
import edu.uio.troletrace.movilidad.dto.EstadoCorredorDto;
import edu.uio.troletrace.movilidad.dto.EstadoParadaDto;
import edu.uio.troletrace.movilidad.dto.MapaCalorDto;
import edu.uio.troletrace.movilidad.dto.OpcionParadaDto;
import edu.uio.troletrace.movilidad.dto.RecomendacionDto;
import edu.uio.troletrace.movilidad.dto.ResumenDto;
import edu.uio.troletrace.movilidad.rules.ModeloViaje;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.ruta.repository.RutaRepository;
import edu.uio.troletrace.shared.exception.BusinessException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import edu.uio.troletrace.shared.util.Geo;
import edu.uio.troletrace.simulacion.repository.SimulacionRepository;
import edu.uio.troletrace.simulacion.rules.ModeloDemanda;
import edu.uio.troletrace.unidad.repository.UnidadRepository;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de MovilidadService.
 *
 * Cómo se estima cuánta gente hay en cada parada a una hora dada:
 *  1. Si se consulta "ahora" y hay lecturas de los últimos 20 minutos (SOAP, API externa, manual o la
 *     simulación del día), se usa la más reciente → TIEMPO_REAL / SIMULADO.
 *  2. Si no, la predicción histórica de la misma franja horaria (±20 min):
 *     - con 3 o más conteos REALES (manual, SOAP o sensores) de las últimas 8 semanas en el mismo tipo de día
 *       (laborable o fin de semana) → su promedio → HISTORICO_REAL;
 *     - si todavía no hay suficientes datos reales, el promedio de todo lo guardado, simulación incluida → HISTORICO.
 *     En ambos casos +15 % si Open-Meteo reporta lluvia.
 *  3. Fuera del horario de servicio (05:30 – 23:00) → SIN_SERVICIO.
 */
@Service
@Transactional(readOnly = true)
public class MovilidadServiceImpl implements MovilidadService {

    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    private static final int BUSES_EN_VENTANA = 5;
    /** Conteos reales mínimos en la franja para confiar en ellos en lugar del modelo. */
    static final int MIN_CONTEOS_REALES = 3;

    private final ParadaRepository paradas;
    private final RutaRepository rutas;
    private final UnidadRepository unidades;
    private final AlertaRepository alertas;
    private final LecturaClimaRepository clima;
    private final SimulacionRepository simulaciones;
    private final JdbcTemplate jdbc;
    /** Promedio por parada de cada franja (clave: minuto del día y si es fin de semana); 20 s de vida. */
    private final CacheBreve<Integer, Map<Long, double[]>> franjas;
    private final CacheBreve<Boolean, MapaCalorDto> mapasCalor;

    public MovilidadServiceImpl(ParadaRepository paradas, RutaRepository rutas, UnidadRepository unidades, AlertaRepository alertas,
                                LecturaClimaRepository clima, SimulacionRepository simulaciones, JdbcTemplate jdbc,
                                @Value("${troletrace.movilidad.cache-segundos:20}") int cacheSegundos) {
        this.paradas = paradas;
        this.rutas = rutas;
        this.unidades = unidades;
        this.alertas = alertas;
        this.clima = clima;
        this.simulaciones = simulaciones;
        this.jdbc = jdbc;
        // 0 = sin caché (pruebas). El mapa de calor cambia poco: vive 3 veces más.
        this.franjas = new CacheBreve<>(Duration.ofSeconds(cacheSegundos), 3000);
        this.mapasCalor = new CacheBreve<>(Duration.ofSeconds(cacheSegundos * 3L), 1);
    }

    @Override
    public EstadoCorredorDto estado(Integer minutoDelDia, Long destinoId) {
        ZonedDateTime ahora = ZonedDateTime.now(QUITO);
        int minutoActual = ahora.getHour() * 60 + ahora.getMinute();
        int minuto = minutoDelDia == null ? minutoActual : Math.floorMod(minutoDelDia, 1440);
        List<Parada> lista = paradas.findByActivaTrueOrderByOrdenAsc();
        if (lista.isEmpty()) throw new BusinessException("No hay paradas activas");
        Parada destino = destinoId == null ? lista.get(0) : lista.stream().filter(p -> p.getId().equals(destinoId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Parada destino", destinoId));

        LecturaClima ultimoClima = climaReciente();
        boolean lluvia = esLluvia(ultimoClima);
        boolean enServicio = minuto >= ModeloDemanda.INICIO_SERVICIO && minuto <= ModeloDemanda.FIN_SERVICIO;

        Map<Long, Object[]> reales = minuto == minutoActual && enServicio ? lecturasRecientes() : Map.of();
        Map<Long, double[]> historico = enServicio ? promedioFranja(minuto, ahora) : Map.of();

        int n = lista.size();
        int[] personas = new int[n];
        String[] fuentes = new String[n];
        for (int i = 0; i < n; i++) {
            Parada p = lista.get(i);
            Object[] real = reales.get(p.getId());
            if (!enServicio) {
                personas[i] = 0;
                fuentes[i] = "SIN_SERVICIO";
            } else if (real != null) {
                personas[i] = (Integer) real[0];
                fuentes[i] = "SIMULACION".equals(real[1]) ? "SIMULADO" : "TIEMPO_REAL";
            } else {
                double[] h = historico.getOrDefault(p.getId(), new double[]{0, 0, 0});
                boolean conReales = h[1] >= MIN_CONTEOS_REALES;
                personas[i] = (int) Math.round((conReales ? h[0] : h[2]) * (lluvia ? 1.15 : 1.0));
                fuentes[i] = conReales ? "HISTORICO_REAL" : "HISTORICO";
            }
        }

        // Carga estimada del trolebús al llegar a cada parada, en el sentido hacia el destino.
        int idxDestino = lista.indexOf(destino);
        double[] cargaSN = new double[n];
        double[] cargaNS = new double[n];
        double carga = 0;
        for (int i = n - 1; i >= 0; i--) { // viaja al norte: viene desde el sur (orden mayor)
            cargaSN[i] = carga;
            carga = carga * 0.9 + personas[i] * 0.5;
        }
        carga = 0;
        for (int i = 0; i < n; i++) { // viaja al sur: viene desde el norte
            cargaNS[i] = carga;
            carga = carga * 0.9 + personas[i] * 0.5;
        }

        List<EstadoParadaDto> estados = new ArrayList<>(n);
        int total = 0;
        int criticas = 0;
        for (int i = 0; i < n; i++) {
            Parada p = lista.get(i);
            double pct = ModeloViaje.porcentaje(personas[i], p.getCapacidad());
            double espera = enServicio ? ModeloViaje.minutosEspera(pct) : 0;
            double viaje = 0;
            if (i != idxDestino) {
                int desde = Math.min(i, idxDestino);
                int hasta = Math.max(i, idxDestino);
                double sumaPct = 0;
                for (int j = desde + 1; j < hasta; j++) sumaPct += ModeloViaje.porcentaje(personas[j], lista.get(j).getCapacidad());
                int intermedias = hasta - desde - 1;
                viaje = ModeloViaje.minutosViaje(p.getKmDesdeLabrador(), destino.getKmDesdeLabrador(), intermedias, minuto, lluvia,
                        intermedias == 0 ? 0 : sumaPct / intermedias);
            }
            double cargaLlegada = i > idxDestino ? cargaSN[i] : cargaNS[i];
            int cargaPct = (int) Math.round(Math.min(160, cargaLlegada / BUSES_EN_VENTANA / ModeloViaje.CAPACIDAD_UNIDAD * 100));
            estados.add(new EstadoParadaDto(p.getId(), p.getCodigo(), p.getNombre(), p.getOrden(), p.getTipo(), p.getSector(),
                    p.getLatitud(), p.getLongitud(), p.getKmDesdeLabrador(), p.getCapacidad(), p.getConexiones(),
                    personas[i], (int) Math.round(pct), ModeloViaje.nivel(pct).name(), fuentes[i],
                    redondear(espera), redondear(viaje), cargaPct));
            total += personas[i];
            if (pct >= 100) criticas++;
        }
        long instante = ahora.withHour(minuto / 60).withMinute(minuto % 60).withSecond(0).withNano(0).toInstant().toEpochMilli();
        return new EstadoCorredorDto(instante, hhmm(minuto), destino.getId(), destino.getNombre(), lluvia,
                ultimoClima == null ? null : ultimoClima.getDescripcion(), ultimoClima == null ? null : ultimoClima.getTemperatura(),
                total, criticas, estados);
    }

    @Override
    public RecomendacionDto recomendar(Long origenParadaId, Double lat, Double lon, Long destinoId, Integer minutoDelDia, Integer radioMetros) {
        Parada origen = null;
        if (origenParadaId != null) {
            origen = paradas.findById(origenParadaId).orElseThrow(() -> new ResourceNotFoundException("Parada", origenParadaId));
            lat = origen.getLatitud();
            lon = origen.getLongitud();
        }
        if (lat == null || lon == null) throw new BusinessException("Indica una parada de origen o tu ubicación (lat, lon)");
        int radio = radioMetros == null ? 1200 : Math.max(300, Math.min(radioMetros, 3000));
        EstadoCorredorDto corredor = estado(minutoDelDia, destinoId);

        final double oLat = lat;
        final double oLon = lon;
        final Long origenId = origen == null ? null : origen.getId();
        List<EstadoParadaDto> candidatas = corredor.paradas().stream()
                .filter(e -> !e.paradaId().equals(corredor.destinoId()))
                .filter(e -> e.paradaId().equals(origenId) || Geo.metros(oLat, oLon, e.latitud(), e.longitud()) <= radio)
                .toList();
        if (candidatas.isEmpty()) {
            candidatas = corredor.paradas().stream().filter(e -> !e.paradaId().equals(corredor.destinoId()))
                    .sorted(Comparator.comparingDouble(e -> Geo.metros(oLat, oLon, e.latitud(), e.longitud()))).limit(3).toList();
        }
        if (candidatas.isEmpty()) throw new BusinessException("Ya estás en el destino");

        int ordenDestino = corredor.paradas().stream().filter(e -> e.paradaId().equals(corredor.destinoId())).findFirst()
                .map(EstadoParadaDto::orden).orElse(1);
        List<OpcionParadaDto> opciones = new ArrayList<>();
        for (EstadoParadaDto e : candidatas) {
            int metros = (int) Math.round(Geo.metros(oLat, oLon, e.latitud(), e.longitud()));
            double caminata = redondear(ModeloViaje.minutosCaminata(metros));
            double total = redondear(caminata + e.minutosEspera() + e.minutosAlDestino());
            double costo = redondear(ModeloViaje.costo(total, e.ocupacionPct(), e.cargaUnidadPct()));
            int comodidad = (int) Math.max(0, Math.min(100, Math.round(100 - 0.45 * Math.min(e.ocupacionPct(), 150) - 0.3 * Math.min(e.cargaUnidadPct(), 150))));
            String sentido = e.orden() > ordenDestino ? "SN" : "NS";
            String explicacion = (metros < 30 ? "Estás en la parada" : "Caminas " + fmt(caminata) + " min (" + metros + " m)")
                    + " · " + e.personas() + " personas esperando (" + e.ocupacionPct() + " %, " + e.nivel().toLowerCase() + ")"
                    + " · el trole llega con ~" + e.cargaUnidadPct() + " % de carga"
                    + " · llegas a " + corredor.destino() + " en " + fmt(total) + " min";
            opciones.add(new OpcionParadaDto(e, metros, caminata, e.minutosEspera(), e.minutosAlDestino(), total, costo, comodidad, sentido, explicacion));
        }
        opciones.sort(Comparator.comparingDouble(OpcionParadaDto::costo));
        OpcionParadaDto mejor = opciones.get(0);
        OpcionParadaDto actual = origenId == null ? null : opciones.stream().filter(o -> o.parada().paradaId().equals(origenId)).findFirst().orElse(null);

        String resumen;
        if ("SIN_SERVICIO".equals(mejor.parada().fuente())) {
            resumen = "A las " + corredor.hora() + " el Trolebús no está en servicio (opera de 05:30 a 23:00).";
        } else if (actual == null || actual == mejor) {
            resumen = "Tu mejor opción es " + mejor.parada().nombre() + ": " + mejor.parada().personas() + " personas esperando ("
                    + mejor.parada().ocupacionPct() + " %) y llegas a " + corredor.destino() + " en " + Math.round(mejor.minutosTotales()) + " min.";
        } else {
            int menos = actual.parada().ocupacionPct() - mejor.parada().ocupacionPct();
            double dif = mejor.minutosTotales() - actual.minutosTotales();
            resumen = "Te conviene ir a " + mejor.parada().nombre() + " (" + fmt(mejor.minutosCaminata()) + " min a pie): "
                    + (menos > 0 ? menos + " puntos menos de ocupación que " + actual.parada().nombre() : "viajas más cómodo que desde " + actual.parada().nombre())
                    + (dif <= 0 ? " y además llegas " + Math.round(-dif) + " min antes" : " a cambio de " + Math.max(1, Math.round(dif)) + " min más de viaje") + ".";
        }
        if (corredor.lluvia()) resumen += " Está lloviendo en Quito: las paradas se llenan más y el trole va más lento.";
        String nombreOrigen = origen != null ? origen.getNombre() : "Tu ubicación";
        return new RecomendacionDto(nombreOrigen, corredor.destino(), corredor.hora(), corredor.lluvia(), mejor, opciones, resumen);
    }

    /** Datos nuevos de afluencia (SOAP, CSV, conteo, sensores, simulación): los promedios guardados ya no sirven. */
    @EventListener
    public void alActualizarDatos(DatosActualizadosEvent e) {
        franjas.limpiar();
        mapasCalor.limpiar();
    }

    @Override
    public MapaCalorDto mapaCalor() {
        return mapasCalor.obtener(Boolean.TRUE, this::calcularMapaCalor);
    }

    private MapaCalorDto calcularMapaCalor() {
        List<Integer> horas = new ArrayList<>();
        for (int h = 5; h <= 22; h++) horas.add(h);
        Map<Long, MapaCalorDto.Fila> filas = new LinkedHashMap<>();
        for (Parada p : paradas.findByActivaTrueOrderByOrdenAsc()) {
            List<Integer> valores = new ArrayList<>();
            for (int i = 0; i < horas.size(); i++) valores.add(0);
            filas.put(p.getId(), new MapaCalorDto.Fila(p.getId(), p.getNombre(), p.getOrden(), valores));
        }
        jdbc.query("""
                SELECT a.parada_id, a.minuto_quito / 60 AS h,
                       ROUND(AVG(a.personas_espera) * 100.0 / MAX(p.capacidad))::int AS pct
                FROM afluencia a JOIN parada p ON p.id = a.parada_id
                GROUP BY a.parada_id, h
                """, rs -> {
            MapaCalorDto.Fila f = filas.get(rs.getLong("parada_id"));
            int h = rs.getInt("h");
            if (f != null && h >= 5 && h <= 22) f.ocupacionPct().set(h - 5, rs.getInt("pct"));
        });
        return new MapaCalorDto(horas, new ArrayList<>(filas.values()));
    }

    @Override
    public ResumenDto resumen() {
        EstadoCorredorDto ahora = estado(null, null);
        EstadoParadaDto peor = ahora.paradas().stream().max(Comparator.comparingInt(EstadoParadaDto::ocupacionPct)).orElse(null);
        Long registros = jdbc.queryForObject("SELECT COUNT(*) FROM afluencia", Long.class);
        Long ultimaSim = simulaciones.findAll(Sort.by(Sort.Direction.DESC, "id")).stream().findFirst().map(s -> s.getId()).orElse(null);
        int rutasActivas = (int) rutas.findAll().stream().filter(r -> Boolean.TRUE.equals(r.getActiva())).count();
        return new ResumenDto(registros == null ? 0 : registros, ahora.paradas().size(), rutasActivas,
                unidades.countByEstado("OPERATIVA"), alertas.countByAtendidaFalse(), ahora.personasEsperando(),
                peor == null ? null : peor.nombre(), peor == null ? 0 : peor.ocupacionPct(), ahora.clima(), ahora.temperatura(), ultimaSim);
    }

    // ---------------------------------------------------------------- consultas auxiliares

    /** Última lectura de los últimos 20 minutos por parada: [personas, fuente]. */
    private Map<Long, Object[]> lecturasRecientes() {
        Map<Long, Object[]> m = new HashMap<>();
        jdbc.query("""
                SELECT DISTINCT ON (parada_id) parada_id, personas_espera, fuente
                FROM afluencia
                WHERE registrado_en BETWEEN now() - INTERVAL '20 minutes' AND now() + INTERVAL '1 minute'
                ORDER BY parada_id, registrado_en DESC
                """, rs -> {
            m.put(rs.getLong("parada_id"), new Object[]{rs.getInt("personas_espera"), rs.getString("fuente")});
        });
        return m;
    }

    /**
     * Por parada, en la misma franja del día (±20 min): [promedio real, cantidad de conteos reales, promedio total].
     * "Real" = fuente distinta de SIMULACION, de las últimas 8 semanas y del mismo tipo de día que hoy.
     */
    private Map<Long, double[]> promedioFranja(int minuto, ZonedDateTime ahora) {
        boolean finDeSemana = ahora.getDayOfWeek().getValue() >= 6;
        return franjas.obtener(minuto * 2 + (finDeSemana ? 1 : 0), () -> consultarFranja(minuto, finDeSemana));
    }

    private Map<Long, double[]> consultarFranja(int minuto, boolean finDeSemana) {
        Map<Long, double[]> m = new HashMap<>();
        jdbc.query("""
                SELECT parada_id,
                       AVG(personas_espera) FILTER (WHERE es_real) AS prom_real,
                       COUNT(*) FILTER (WHERE es_real) AS n_real,
                       AVG(personas_espera) AS prom_total
                FROM (
                    SELECT parada_id, personas_espera,
                           fuente <> 'SIMULACION'
                             AND registrado_en >= now() - INTERVAL '56 days'
                             AND (EXTRACT(ISODOW FROM registrado_en AT TIME ZONE 'America/Guayaquil') >= 6) = ? AS es_real
                    FROM afluencia
                    WHERE minuto_quito BETWEEN ? AND ?
                      AND ABS(EXTRACT(EPOCH FROM ((registrado_en AT TIME ZONE 'America/Guayaquil')::time - make_time(?, ?, 0)))) <= 1200
                ) f
                GROUP BY parada_id
                """, rs -> {
            m.put(rs.getLong("parada_id"), new double[]{rs.getDouble("prom_real"), rs.getLong("n_real"), rs.getDouble("prom_total")});
        }, finDeSemana, minuto - 21, minuto + 20, minuto / 60, minuto % 60);
        return m;
    }

    private LecturaClima climaReciente() {
        return clima.findFirstByOrderByRegistradoEnDesc()
                .filter(c -> c.getRegistradoEn() != null && Duration.between(c.getRegistradoEn(), Instant.now()).toHours() < 3)
                .orElse(null);
    }

    /** Lluvia: precipitación ≥ 0.3 mm o código WMO de llovizna/lluvia/chubasco/tormenta. */
    static boolean esLluvia(LecturaClima c) {
        if (c == null) return false;
        if (c.getPrecipitacion() != null && c.getPrecipitacion() >= 0.3) return true;
        Integer w = c.getCodigoTiempo();
        return w != null && ((w >= 51 && w <= 67) || (w >= 80 && w <= 82) || w >= 95);
    }

    private static double redondear(double v) {
        return Math.round(v * 10) / 10.0;
    }

    private static String fmt(double v) {
        return v == Math.floor(v) ? String.valueOf((int) v) : String.valueOf(redondear(v));
    }

    private static String hhmm(int minuto) {
        return "%02d:%02d".formatted(minuto / 60, minuto % 60);
    }
}
