package edu.uio.troletrace.integracion.soap.afluencia.service;

import edu.uio.troletrace.afluencia.rules.ReglasAfluencia;

import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import edu.uio.troletrace.clima.repository.LecturaClimaRepository;
import org.springframework.context.ApplicationEventPublisher;
import edu.uio.troletrace.afluencia.model.Afluencia;
import edu.uio.troletrace.afluencia.repository.AfluenciaRepository;
import edu.uio.troletrace.alerta.model.Alerta;
import edu.uio.troletrace.alerta.repository.AlertaRepository;
import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.integracion.soap.afluencia.exception.SoapFaultException;
import edu.uio.troletrace.integracion.soap.afluencia.request.RegistrarAfluenciaRequest;
import edu.uio.troletrace.integracion.soap.afluencia.response.ConsultarParadaResponse;
import edu.uio.troletrace.integracion.soap.afluencia.response.RegistrarAfluenciaResponse;
import edu.uio.troletrace.movilidad.dto.EstadoParadaDto;
import edu.uio.troletrace.movilidad.service.MovilidadService;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.enums.FuenteDato;
import edu.uio.troletrace.shared.enums.NivelOcupacion;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación: guarda la lectura recibida por SOAP en la tabla afluencia (fuente SOAP) y, si la parada
 * supera su capacidad, abre una alerta. ConsultarParada reutiliza MovilidadService (mismo cálculo que la web).
 */
@Service
public class AfluenciaSoapServiceImpl implements AfluenciaSoapService {

    private final ParadaRepository paradas;
    private final AfluenciaRepository afluencias;
    private final AlertaRepository alertas;
    private final MovilidadService movilidad;
    private final ActividadService actividad;
    private final ApplicationEventPublisher eventos;
    private final LecturaClimaRepository clima;

    public AfluenciaSoapServiceImpl(ParadaRepository paradas, AfluenciaRepository afluencias, AlertaRepository alertas,
                                    MovilidadService movilidad, ActividadService actividad, ApplicationEventPublisher eventos,
                                    LecturaClimaRepository clima) {
        this.eventos = eventos;
        this.clima = clima;
        this.paradas = paradas;
        this.afluencias = afluencias;
        this.alertas = alertas;
        this.movilidad = movilidad;
        this.actividad = actividad;
    }

    @Override
    @Transactional
    public RegistrarAfluenciaResponse registrar(RegistrarAfluenciaRequest r) {
        Parada p = buscar(r.codigoParada());
        Instant ts = r.fechaHora() == null ? Instant.now() : r.fechaHora();
        // mismas reglas que el alta REST y las cargas masivas
        ReglasAfluencia.Motivo m = ReglasAfluencia.validar(p, r.codigoParada(), ts, r.personasEspera(), r.ingresos(), r.salidas(), r.sentido(), Instant.now());
        if (m != null) throw new SoapFaultException(m.codigo(), m.mensaje(), true);
        Afluencia a = new Afluencia();
        a.setParadaId(p.getId());
        a.setRegistradoEn(ts);
        a.setPersonasEspera(r.personasEspera());
        a.setIngresos(r.ingresos() == null ? 0 : r.ingresos());
        a.setSalidas(r.salidas() == null ? 0 : r.salidas());
        a.setSentido(r.sentido() == null ? "SN" : r.sentido());
        a.setFuente(FuenteDato.SOAP.name());
        a.setLecturaClimaId(clima.findFirstByOrderByRegistradoEnDesc().map(l -> l.getId()).orElse(null));
        a = afluencias.saveAndFlush(a);

        int pct = (int) Math.round(r.personasEspera() * 100.0 / p.getCapacidad());
        NivelOcupacion nivel = NivelOcupacion.de(pct);
        boolean alerta = nivel == NivelOcupacion.CRITICA || nivel == NivelOcupacion.ALTA && pct >= 85;
        if (alerta) {
            Alerta al = new Alerta();
            al.setParadaId(p.getId());
            al.setNivel(nivel == NivelOcupacion.CRITICA ? "CRITICA" : "ALTA");
            al.setMensaje("[SOAP] " + p.getNombre() + ": " + r.personasEspera() + " personas esperando (" + pct + " % de capacidad)");
            al.setOcupacionPct(pct);
            al.setAtendida(false);
            al.setAfluenciaId(a.getId());
            alertas.save(al);
        }
        eventos.publishEvent(new DatosActualizadosEvent("afluencia", p.getId(), 1, FuenteDato.SOAP.name()));
        actividad.registrar("SOAP RegistrarAfluencia: " + p.getNombre() + " · " + r.personasEspera() + " personas", "ext");
        return new RegistrarAfluenciaResponse(a.getId(), p.getNombre(), pct, nivel.name(), alerta,
                "Registro guardado en PostgreSQL (afluencia #" + a.getId() + ")");
    }

    @Override
    @Transactional(readOnly = true)
    public ConsultarParadaResponse consultar(String codigoParada) {
        Parada p = buscar(codigoParada);
        EstadoParadaDto e = movilidad.estado(null, null).paradas().stream()
                .filter(x -> x.paradaId().equals(p.getId())).findFirst()
                .orElseThrow(() -> new SoapFaultException("PARADA_INACTIVA", "La parada " + p.getNombre() + " está fuera de servicio", true));
        return new ConsultarParadaResponse(p.getCodigo(), p.getNombre(), e.personas(), e.ocupacionPct(), e.nivel(),
                e.minutosAlDestino(), e.fuente());
    }

    private Parada buscar(String codigo) {
        return paradas.findByCodigoIgnoreCase(codigo == null ? "" : codigo.trim())
                .orElseThrow(() -> new SoapFaultException("PARADA_DESCONOCIDA", "No existe la parada con código '" + codigo + "'", true));
    }
}
