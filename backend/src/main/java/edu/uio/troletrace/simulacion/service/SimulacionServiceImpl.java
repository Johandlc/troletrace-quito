package edu.uio.troletrace.simulacion.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.simulacion.dto.SimulacionDto;
import edu.uio.troletrace.simulacion.mapper.SimulacionMapper;
import edu.uio.troletrace.simulacion.model.Simulacion;
import edu.uio.troletrace.simulacion.repository.SimulacionRepository;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de SimulacionService: reglas de negocio de lotes de simulación de afluencia.
 * Transaccional, sin conocimiento de HTTP ni JSON. Cada alta y baja queda en la auditoría.
 */
@Service
@Transactional
public class SimulacionServiceImpl implements SimulacionService {

    private final SimulacionRepository repository;
    private final SimulacionMapper mapper;
    private final ActividadService actividad;

    public SimulacionServiceImpl(SimulacionRepository repository, SimulacionMapper mapper, ActividadService actividad) {
        this.repository = repository;
        this.mapper = mapper;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    @Override
    public List<SimulacionDto> listar() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "creadoEn")).stream().map(mapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public SimulacionDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public SimulacionDto crear(SimulacionDto dto) {
        Simulacion e = new Simulacion();
        mapper.aplicar(dto, e);
        if (e.getSemilla() == null) e.setSemilla(System.currentTimeMillis());
        if (e.getFechaBase() == null) e.setFechaBase(java.time.LocalDate.now(java.time.ZoneId.of("America/Guayaquil")));
        if (e.getFactorLluvia() == null) e.setFactorLluvia(1.0);
        if (e.getEstado() == null) e.setEstado("PENDIENTE");
        if (e.getRegistrosGenerados() == null) e.setRegistrosGenerados(0);
        Simulacion guardado = repository.save(e);
        actividad.registrar("Simulación creada: #" + guardado.getId(), "int");
        return mapper.toDto(guardado);
    }

    @Override
    public SimulacionDto reemplazar(Long id, SimulacionDto dto) {
        Simulacion e = buscar(id);
        mapper.aplicar(dto, e);
        actividad.registrar("Simulación actualizada: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public SimulacionDto actualizar(Long id, SimulacionDto dto) {
        Simulacion e = buscar(id);
        mapper.aplicar(dto, e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        Simulacion e = buscar(id);
        repository.delete(e);
        actividad.registrar("Simulación eliminada: #" + id, "danger");
    }

    private Simulacion buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Simulación", id));
    }
}
