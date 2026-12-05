package edu.uio.troletrace.parada.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.parada.dto.ParadaDto;
import edu.uio.troletrace.parada.mapper.ParadaMapper;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.exception.ConflictoException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de ParadaService: reglas de negocio de paradas y estaciones del corredor Trolebús.
 * Transaccional, sin conocimiento de HTTP ni JSON. Cada alta y baja queda en la auditoría.
 */
@Service
@Transactional
public class ParadaServiceImpl implements ParadaService {

    private final ParadaRepository repository;
    private final ParadaMapper mapper;
    private final ActividadService actividad;

    public ParadaServiceImpl(ParadaRepository repository, ParadaMapper mapper, ActividadService actividad) {
        this.repository = repository;
        this.mapper = mapper;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    @Override
    public List<ParadaDto> listar() {
        return repository.findAll(Sort.by(Sort.Direction.ASC, "orden")).stream().map(mapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public ParadaDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public ParadaDto crear(ParadaDto dto) {
        validarUnico(dto.codigo(), null);
        Parada e = new Parada();
        mapper.aplicar(dto, e);
        if (e.getKmDesdeLabrador() == null) e.setKmDesdeLabrador(0.0);
        if (e.getActiva() == null) e.setActiva(Boolean.TRUE);
        Parada guardado = repository.save(e);
        actividad.registrar("Parada creada: #" + guardado.getId(), "int");
        return mapper.toDto(guardado);
    }

    @Override
    public ParadaDto reemplazar(Long id, ParadaDto dto) {
        validarUnico(dto.codigo(), id);
        Parada e = buscar(id);
        mapper.aplicar(dto, e);
        actividad.registrar("Parada actualizada: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public ParadaDto actualizar(Long id, ParadaDto dto) {
        validarUnico(dto.codigo(), id);
        Parada e = buscar(id);
        mapper.aplicar(dto, e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        Parada e = buscar(id);
        repository.delete(e);
        actividad.registrar("Parada eliminada: #" + id, "danger");
    }

    private Parada buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Parada", id));
    }

    private void validarUnico(String codigo, Long idActual) {
        if (codigo == null) return;
        repository.findByCodigoIgnoreCase(codigo.trim()).filter(x -> !x.getId().equals(idActual)).ifPresent(x -> {
            throw new ConflictoException("Ya existe parada con codigo '" + codigo + "'");
        });
    }
}
