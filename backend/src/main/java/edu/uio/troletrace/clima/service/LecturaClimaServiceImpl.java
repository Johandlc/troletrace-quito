package edu.uio.troletrace.clima.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.clima.dto.LecturaClimaDto;
import edu.uio.troletrace.clima.mapper.LecturaClimaMapper;
import edu.uio.troletrace.clima.model.LecturaClima;
import edu.uio.troletrace.clima.repository.LecturaClimaRepository;
import java.time.Instant;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de LecturaClimaService: reglas de negocio de lecturas de clima de Quito traídas de la API externa Open-Meteo.
 * Transaccional, sin conocimiento de HTTP ni JSON. Cada alta y baja queda en la auditoría.
 */
@Service
@Transactional
public class LecturaClimaServiceImpl implements LecturaClimaService {

    private final LecturaClimaRepository repository;
    private final LecturaClimaMapper mapper;
    private final ActividadService actividad;

    public LecturaClimaServiceImpl(LecturaClimaRepository repository, LecturaClimaMapper mapper, ActividadService actividad) {
        this.repository = repository;
        this.mapper = mapper;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    @Override
    public List<LecturaClimaDto> listar() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "registradoEn")).stream().map(mapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public LecturaClimaDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public LecturaClimaDto crear(LecturaClimaDto dto) {
        LecturaClima e = new LecturaClima();
        mapper.aplicar(dto, e);
        if (e.getRegistradoEn() == null) e.setRegistradoEn(Instant.now());
        if (e.getFuente() == null) e.setFuente("Manual");
        LecturaClima guardado = repository.save(e);
        actividad.registrar("Lectura de clima creada: #" + guardado.getId(), "int");
        return mapper.toDto(guardado);
    }

    @Override
    public LecturaClimaDto reemplazar(Long id, LecturaClimaDto dto) {
        LecturaClima e = buscar(id);
        mapper.aplicar(dto, e);
        actividad.registrar("Lectura de clima actualizada: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public LecturaClimaDto actualizar(Long id, LecturaClimaDto dto) {
        LecturaClima e = buscar(id);
        mapper.aplicar(dto, e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        LecturaClima e = buscar(id);
        repository.delete(e);
        actividad.registrar("Lectura de clima eliminada: #" + id, "danger");
    }

    private LecturaClima buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Lectura de clima", id));
    }
}
