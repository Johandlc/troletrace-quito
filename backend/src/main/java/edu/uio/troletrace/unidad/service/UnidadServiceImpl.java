package edu.uio.troletrace.unidad.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.unidad.dto.UnidadDto;
import edu.uio.troletrace.unidad.mapper.UnidadMapper;
import edu.uio.troletrace.unidad.model.Unidad;
import edu.uio.troletrace.unidad.repository.UnidadRepository;
import edu.uio.troletrace.shared.exception.ConflictoException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de UnidadService: reglas de negocio de unidades (trolebuses eléctricos) de la flota.
 * Transaccional, sin conocimiento de HTTP ni JSON. Cada alta y baja queda en la auditoría.
 */
@Service
@Transactional
public class UnidadServiceImpl implements UnidadService {

    private final UnidadRepository repository;
    private final UnidadMapper mapper;
    private final ActividadService actividad;

    public UnidadServiceImpl(UnidadRepository repository, UnidadMapper mapper, ActividadService actividad) {
        this.repository = repository;
        this.mapper = mapper;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    @Override
    public List<UnidadDto> listar() {
        return repository.findAll(Sort.by(Sort.Direction.ASC, "codigo")).stream().map(mapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public UnidadDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public UnidadDto crear(UnidadDto dto) {
        validarUnico(dto.codigo(), null);
        Unidad e = new Unidad();
        mapper.aplicar(dto, e);
        if (e.getOcupacion() == null) e.setOcupacion(0);
        Unidad guardado = repository.save(e);
        actividad.registrar("Unidad creada: #" + guardado.getId(), "int");
        return mapper.toDto(guardado);
    }

    @Override
    public UnidadDto reemplazar(Long id, UnidadDto dto) {
        validarUnico(dto.codigo(), id);
        Unidad e = buscar(id);
        mapper.aplicar(dto, e);
        actividad.registrar("Unidad actualizada: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public UnidadDto actualizar(Long id, UnidadDto dto) {
        validarUnico(dto.codigo(), id);
        Unidad e = buscar(id);
        mapper.aplicar(dto, e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        Unidad e = buscar(id);
        repository.delete(e);
        actividad.registrar("Unidad eliminada: #" + id, "danger");
    }

    private Unidad buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Unidad", id));
    }

    private void validarUnico(String codigo, Long idActual) {
        if (codigo == null) return;
        repository.findByCodigoIgnoreCase(codigo.trim()).filter(x -> !x.getId().equals(idActual)).ifPresent(x -> {
            throw new ConflictoException("Ya existe unidad con codigo '" + codigo + "'");
        });
    }
}
