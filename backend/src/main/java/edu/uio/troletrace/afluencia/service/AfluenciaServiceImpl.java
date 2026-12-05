package edu.uio.troletrace.afluencia.service;

import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import org.springframework.context.ApplicationEventPublisher;
import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.afluencia.dto.AfluenciaDto;
import edu.uio.troletrace.afluencia.mapper.AfluenciaMapper;
import edu.uio.troletrace.afluencia.model.Afluencia;
import edu.uio.troletrace.afluencia.repository.AfluenciaRepository;
import java.time.Instant;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import edu.uio.troletrace.shared.response.Pagina;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de AfluenciaService: reglas de negocio de registros de afluencia (personas esperando en cada parada).
 * Transaccional, sin conocimiento de HTTP ni JSON. Cada alta y baja queda en la auditoría.
 */
@Service
@Transactional
public class AfluenciaServiceImpl implements AfluenciaService {

    private final AfluenciaRepository repository;
    private final AfluenciaMapper mapper;
    private final ActividadService actividad;
    private final ApplicationEventPublisher eventos;

    public AfluenciaServiceImpl(AfluenciaRepository repository, AfluenciaMapper mapper, ActividadService actividad,
                                ApplicationEventPublisher eventos) {
        this.repository = repository;
        this.mapper = mapper;
        this.actividad = actividad;
        this.eventos = eventos;
    }

    @Transactional(readOnly = true)
    @Override
    public Pagina<AfluenciaDto> listar(Long paradaId, String fuente, int pagina, int tamano) {
        Pageable p = PageRequest.of(Math.max(pagina, 0), Math.min(Math.max(tamano, 1), 500), Sort.by(Sort.Direction.DESC, "registradoEn"));
        boolean conFuente = fuente != null && !fuente.isBlank();
        Page<Afluencia> r;
        if (paradaId != null && conFuente) r = repository.findByParadaIdAndFuente(paradaId, fuente, p);
        else if (paradaId != null) r = repository.findByParadaId(paradaId, p);
        else if (conFuente) r = repository.findByFuente(fuente, p);
        else r = repository.findAll(p);
        return new Pagina<>(r.getContent().stream().map(mapper::toDto).toList(), r.getTotalElements(), r.getNumber(), r.getSize());
    }

    @Transactional(readOnly = true)
    @Override
    public AfluenciaDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public AfluenciaDto crear(AfluenciaDto dto) {
        Afluencia e = new Afluencia();
        mapper.aplicar(dto, e);
        if (e.getRegistradoEn() == null) e.setRegistradoEn(Instant.now());
        if (e.getIngresos() == null) e.setIngresos(0);
        if (e.getSalidas() == null) e.setSalidas(0);
        if (e.getSentido() == null) e.setSentido("SN");
        if (e.getFuente() == null) e.setFuente("MANUAL");
        Afluencia guardado = repository.save(e);
        actividad.registrar("Registro de afluencia creado: #" + guardado.getId(), "int");
        eventos.publishEvent(new DatosActualizadosEvent("afluencia", guardado.getParadaId(), 1, guardado.getFuente()));
        return mapper.toDto(guardado);
    }

    @Override
    public AfluenciaDto reemplazar(Long id, AfluenciaDto dto) {
        Afluencia e = buscar(id);
        mapper.aplicar(dto, e);
        actividad.registrar("Registro de afluencia actualizado: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public AfluenciaDto actualizar(Long id, AfluenciaDto dto) {
        Afluencia e = buscar(id);
        mapper.aplicar(dto, e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        Afluencia e = buscar(id);
        repository.delete(e);
        actividad.registrar("Registro de afluencia eliminado: #" + id, "danger");
    }

    private Afluencia buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Registro de afluencia", id));
    }
}
