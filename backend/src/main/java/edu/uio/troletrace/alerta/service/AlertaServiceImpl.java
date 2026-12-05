package edu.uio.troletrace.alerta.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.alerta.dto.AlertaDto;
import edu.uio.troletrace.alerta.mapper.AlertaMapper;
import edu.uio.troletrace.alerta.model.Alerta;
import edu.uio.troletrace.alerta.repository.AlertaRepository;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de AlertaService: reglas de negocio de alertas de congestión por parada.
 * Transaccional, sin conocimiento de HTTP ni JSON. Cada alta y baja queda en la auditoría.
 */
@Service
@Transactional
public class AlertaServiceImpl implements AlertaService {

    private final AlertaRepository repository;
    private final AlertaMapper mapper;
    private final ActividadService actividad;

    public AlertaServiceImpl(AlertaRepository repository, AlertaMapper mapper, ActividadService actividad) {
        this.repository = repository;
        this.mapper = mapper;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    @Override
    public List<AlertaDto> listar() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "creadoEn")).stream().map(mapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public AlertaDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public AlertaDto crear(AlertaDto dto) {
        Alerta e = new Alerta();
        mapper.aplicar(dto, e);
        if (e.getAtendida() == null) e.setAtendida(Boolean.FALSE);
        Alerta guardado = repository.save(e);
        actividad.registrar("Alerta creada: #" + guardado.getId(), "int");
        return mapper.toDto(guardado);
    }

    @Override
    public AlertaDto reemplazar(Long id, AlertaDto dto) {
        Alerta e = buscar(id);
        mapper.aplicar(dto, e);
        actividad.registrar("Alerta actualizada: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public AlertaDto actualizar(Long id, AlertaDto dto) {
        Alerta e = buscar(id);
        mapper.aplicar(dto, e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        Alerta e = buscar(id);
        repository.delete(e);
        actividad.registrar("Alerta eliminada: #" + id, "danger");
    }

    private Alerta buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Alerta", id));
    }
}
