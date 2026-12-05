package edu.uio.troletrace.aviso.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.aviso.dto.AvisoDto;
import edu.uio.troletrace.aviso.mapper.AvisoMapper;
import edu.uio.troletrace.aviso.model.Aviso;
import edu.uio.troletrace.aviso.repository.AvisoRepository;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.exception.BusinessException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reglas de avisos: hasta 10 por usuario, parada existente y franja horaria coherente. */
@Service
@Transactional
public class AvisoServiceImpl implements AvisoService {

    static final int MAXIMO = 10;

    private final AvisoRepository repository;
    private final ParadaRepository paradas;
    private final AvisoMapper mapper;
    private final ActividadService actividad;

    public AvisoServiceImpl(AvisoRepository repository, ParadaRepository paradas, AvisoMapper mapper, ActividadService actividad) {
        this.repository = repository;
        this.paradas = paradas;
        this.mapper = mapper;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    @Override
    public List<AvisoDto> mios(Long usuarioId) {
        return repository.findByUsuarioIdOrderByCreadoEnAsc(usuarioId).stream().map(mapper::toDto).toList();
    }

    @Override
    public AvisoDto crearMio(Long usuarioId, AvisoDto dto) {
        if (repository.findByUsuarioIdOrderByCreadoEnAsc(usuarioId).size() >= MAXIMO)
            throw new BusinessException("Puedes tener hasta " + MAXIMO + " avisos");
        Aviso e = new Aviso();
        mapper.aplicar(dto, e);
        e.setUsuarioId(usuarioId);
        e.setUltimoEnvio(null);
        if (e.getActivo() == null) e.setActivo(Boolean.TRUE);
        validar(e);
        return mapper.toDto(repository.save(e));
    }

    @Override
    public AvisoDto actualizarMio(Long usuarioId, Long id, AvisoDto dto) {
        Aviso e = repository.findByIdAndUsuarioId(id, usuarioId).orElseThrow(() -> new ResourceNotFoundException("Aviso", id));
        mapper.aplicar(new AvisoDto(null, null, dto.paradaId(), dto.umbralPct(), dto.horaDesde(), dto.horaHasta(), dto.activo(), null, null, null), e);
        validar(e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminarMio(Long usuarioId, Long id) {
        repository.findByIdAndUsuarioId(id, usuarioId).ifPresent(repository::delete);
    }

    @Override
    public AvisoDto marcarEnviado(Long usuarioId, Long id) {
        Aviso e = repository.findByIdAndUsuarioId(id, usuarioId).orElseThrow(() -> new ResourceNotFoundException("Aviso", id));
        e.setUltimoEnvio(Instant.now());
        return mapper.toDto(e);
    }

    @Transactional(readOnly = true)
    @Override
    public List<AvisoDto> listar() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "creadoEn")).stream().map(mapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public AvisoDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public AvisoDto crear(AvisoDto dto) {
        if (dto.usuarioId() == null) throw new BusinessException("Indica el usuario del aviso");
        Aviso e = new Aviso();
        mapper.aplicar(dto, e);
        if (e.getActivo() == null) e.setActivo(Boolean.TRUE);
        validar(e);
        Aviso g = repository.save(e);
        actividad.registrar("Aviso creado: #" + g.getId(), "int");
        return mapper.toDto(g);
    }

    @Override
    public AvisoDto actualizar(Long id, AvisoDto dto) {
        Aviso e = buscar(id);
        mapper.aplicar(dto, e);
        validar(e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        repository.delete(buscar(id));
        actividad.registrar("Aviso eliminado: #" + id, "danger");
    }

    private void validar(Aviso e) {
        if (e.getParadaId() == null || !paradas.existsById(e.getParadaId())) throw new ResourceNotFoundException("Parada", e.getParadaId());
        boolean desde = e.getHoraDesde() != null; boolean hasta = e.getHoraHasta() != null;
        if (desde != hasta) throw new BusinessException("Indica las dos horas de la franja, o ninguna");
        if (desde && e.getHoraDesde().compareTo(e.getHoraHasta()) >= 0) throw new BusinessException("La hora de inicio debe ser anterior a la de fin");
    }

    private Aviso buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Aviso", id));
    }
}
