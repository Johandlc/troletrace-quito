package edu.uio.troletrace.integracion.externa.service;

import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import org.springframework.context.ApplicationEventPublisher;
import edu.uio.troletrace.afluencia.model.Afluencia;
import edu.uio.troletrace.afluencia.repository.AfluenciaRepository;
import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.clima.dto.LecturaClimaDto;
import edu.uio.troletrace.clima.mapper.LecturaClimaMapper;
import edu.uio.troletrace.clima.model.LecturaClima;
import edu.uio.troletrace.clima.repository.LecturaClimaRepository;
import edu.uio.troletrace.integracion.externa.dto.ResultadoSincronizacionDto;
import edu.uio.troletrace.integracion.externa.openmeteo.client.OpenMeteoClient;
import edu.uio.troletrace.integracion.externa.openmeteo.dto.ClimaActual;
import edu.uio.troletrace.integracion.externa.sensores.client.SensoresClient;
import edu.uio.troletrace.integracion.externa.sensores.dto.ConteoSensorDto;
import edu.uio.troletrace.integracion.externa.sensores.dto.RespuestaSensoresDto;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.enums.FuenteDato;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación: llama a los clientes REST, valida y normaliza cada registro y lo guarda.
 *
 * Reglas para los conteos de sensores:
 *  - La parada debe existir (por código) → si no, se rechaza ("parada desconocida").
 *  - waiting ≥ 0 y la fecha no puede estar más de 5 min en el futuro.
 *  - direction northbound → SN (hacia El Labrador), southbound → NS.
 *  - Se ignoran lecturas repetidas (misma parada y misma hora ya guardadas).
 */
@Service
public class SincronizacionExternaServiceImpl implements SincronizacionExternaService {

    private final OpenMeteoClient openMeteo;
    private final SensoresClient sensores;
    private final LecturaClimaRepository clima;
    private final LecturaClimaMapper climaMapper;
    private final ParadaRepository paradas;
    private final AfluenciaRepository afluencias;
    private final ActividadService actividad;
    private final ApplicationEventPublisher eventos;

    public SincronizacionExternaServiceImpl(OpenMeteoClient openMeteo, SensoresClient sensores, LecturaClimaRepository clima,
                                            LecturaClimaMapper climaMapper, ParadaRepository paradas,
                                            AfluenciaRepository afluencias, ActividadService actividad,
                                            ApplicationEventPublisher eventos) {
        this.eventos = eventos;
        this.openMeteo = openMeteo;
        this.sensores = sensores;
        this.clima = clima;
        this.climaMapper = climaMapper;
        this.paradas = paradas;
        this.afluencias = afluencias;
        this.actividad = actividad;
    }

    @Override
    @Transactional
    public LecturaClimaDto sincronizarClima() {
        ClimaActual c = openMeteo.actual();
        LecturaClima l = new LecturaClima();
        l.setRegistradoEn(c.instante());
        l.setTemperatura(c.temperatura());
        l.setPrecipitacion(c.precipitacion());
        l.setProbabilidadLluvia(c.probabilidadLluvia());
        l.setCodigoTiempo(c.codigoTiempo());
        l.setDescripcion(c.descripcion());
        l.setFuente("Open-Meteo");
        LecturaClima guardada = clima.save(l);
        actividad.registrar("Clima de Quito sincronizado (Open-Meteo): " + c.descripcion() + ", " + c.temperatura() + " °C", "ext");
        return climaMapper.toDto(guardada);
    }

    @Override
    @Transactional
    public ResultadoSincronizacionDto sincronizarSensores() {
        long t0 = System.currentTimeMillis();
        RespuestaSensoresDto r = sensores.conteos();
        Map<String, Parada> porCodigo = paradas.findAll().stream()
                .collect(Collectors.toMap(p -> p.getCodigo().toUpperCase(), Function.identity()));
        List<String> errores = new ArrayList<>();
        List<Afluencia> validas = new ArrayList<>();
        Instant limite = Instant.now().plusSeconds(300);
        for (ConteoSensorDto c : r.readings()) {
            Parada p = c.station() == null ? null : porCodigo.get(c.station().toUpperCase());
            if (p == null) {
                errores.add(c.sensorId() + ": parada desconocida '" + c.station() + "'");
                continue;
            }
            if (c.waiting() == null || c.waiting() < 0) {
                errores.add(c.sensorId() + ": conteo inválido");
                continue;
            }
            Instant ts;
            try {
                ts = OffsetDateTime.parse(c.ts()).toInstant();
            } catch (DateTimeParseException | NullPointerException e) {
                errores.add(c.sensorId() + ": fecha inválida '" + c.ts() + "'");
                continue;
            }
            if (ts.isAfter(limite)) {
                errores.add(c.sensorId() + ": fecha en el futuro");
                continue;
            }
            if (afluencias.existsByParadaIdAndRegistradoEnAndFuente(p.getId(), ts, FuenteDato.API_EXTERNA.name())) {
                errores.add(c.sensorId() + ": lectura repetida (ya guardada)");
                continue;
            }
            Afluencia a = new Afluencia();
            a.setParadaId(p.getId());
            a.setRegistradoEn(ts);
            a.setPersonasEspera(c.waiting());
            a.setIngresos(c.boardings() == null ? 0 : Math.max(0, c.boardings()));
            a.setSalidas(c.alightings() == null ? 0 : Math.max(0, c.alightings()));
            a.setSentido("southbound".equalsIgnoreCase(c.direction()) ? "NS" : "SN");
            a.setFuente(FuenteDato.API_EXTERNA.name());
            validas.add(a);
        }
        afluencias.saveAll(validas);
        if (!validas.isEmpty()) eventos.publishEvent(new DatosActualizadosEvent("afluencia", null, validas.size(), FuenteDato.API_EXTERNA.name()));
        actividad.registrar("API de sensores (" + r.provider() + "): " + validas.size() + " lecturas guardadas, " + errores.size() + " rechazadas", "ext");
        return new ResultadoSincronizacionDto(r.provider(), r.readings().size(), validas.size(), errores.size(), errores,
                System.currentTimeMillis() - t0);
    }
}
