package edu.uio.troletrace.ruta.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.ruta.dto.RutaDto;
import edu.uio.troletrace.ruta.mapper.RutaMapper;
import edu.uio.troletrace.ruta.model.Ruta;
import edu.uio.troletrace.ruta.repository.RutaRepository;
import edu.uio.troletrace.shared.exception.ConflictoException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de RutaService: reglas de negocio de circuitos del Trolebús (C1, C2, C4, C6…).
 * Transaccional, sin conocimiento de HTTP ni JSON. Cada alta y baja queda en la auditoría.
 */
@Service
@Transactional
public class RutaServiceImpl implements RutaService {

    private final RutaRepository repository;
    private final RutaMapper mapper;
    private final ActividadService actividad;

    public RutaServiceImpl(RutaRepository repository, RutaMapper mapper, ActividadService actividad) {
        this.repository = repository;
        this.mapper = mapper;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    @Override
    public List<RutaDto> listar() {
        return repository.findAll(Sort.by(Sort.Direction.ASC, "codigo")).stream().map(mapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public RutaDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public RutaDto crear(RutaDto dto) {
        validarUnico(dto.codigo(), null);
        Ruta e = new Ruta();
        mapper.aplicar(dto, e);
        if (e.getColor() == null) e.setColor("#00205B");
        if (e.getVelocidadKmh() == null) e.setVelocidadKmh(25.0);
        if (e.getActiva() == null) e.setActiva(Boolean.TRUE);
        if (e.getTarifa() == null) e.setTarifa(new java.math.BigDecimal("0.35"));
        Ruta guardado = repository.save(e);
        actividad.registrar("Ruta creada: #" + guardado.getId(), "int");
        return mapper.toDto(guardado);
    }

    @Override
    public RutaDto reemplazar(Long id, RutaDto dto) {
        validarUnico(dto.codigo(), id);
        Ruta e = buscar(id);
        mapper.aplicar(dto, e);
        actividad.registrar("Ruta actualizada: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public RutaDto actualizar(Long id, RutaDto dto) {
        validarUnico(dto.codigo(), id);
        Ruta e = buscar(id);
        mapper.aplicar(dto, e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        Ruta e = buscar(id);
        repository.delete(e);
        actividad.registrar("Ruta eliminada: #" + id, "danger");
    }

    private Ruta buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Ruta", id));
    }

    private void validarUnico(String codigo, Long idActual) {
        if (codigo == null) return;
        repository.findByCodigoIgnoreCase(codigo.trim()).filter(x -> !x.getId().equals(idActual)).ifPresent(x -> {
            throw new ConflictoException("Ya existe ruta con codigo '" + codigo + "'");
        });
    }
}
