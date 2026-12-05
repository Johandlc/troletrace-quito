package edu.uio.troletrace.favorita.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.favorita.dto.ParadaFavoritaDto;
import edu.uio.troletrace.favorita.mapper.ParadaFavoritaMapper;
import edu.uio.troletrace.favorita.model.ParadaFavorita;
import edu.uio.troletrace.favorita.repository.ParadaFavoritaRepository;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.exception.BusinessException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reglas de favoritas: hasta 8 por usuario, sin duplicados y sólo paradas que existen. */
@Service
@Transactional
public class ParadaFavoritaServiceImpl implements ParadaFavoritaService {

    static final int MAXIMO = 8;

    private final ParadaFavoritaRepository repository;
    private final ParadaRepository paradas;
    private final ParadaFavoritaMapper mapper;
    private final ActividadService actividad;

    public ParadaFavoritaServiceImpl(ParadaFavoritaRepository repository, ParadaRepository paradas, ParadaFavoritaMapper mapper,
                                     ActividadService actividad) {
        this.repository = repository;
        this.paradas = paradas;
        this.mapper = mapper;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    @Override
    public List<ParadaFavoritaDto> mias(Long usuarioId) {
        return repository.findByUsuarioIdOrderByCreadoEnAsc(usuarioId).stream().map(mapper::toDto).toList();
    }

    @Override
    public ParadaFavoritaDto agregar(Long usuarioId, ParadaFavoritaDto dto) {
        var existente = repository.findByUsuarioIdAndParadaId(usuarioId, dto.paradaId());
        if (existente.isPresent()) return mapper.toDto(existente.get());
        if (repository.countByUsuarioId(usuarioId) >= MAXIMO) throw new BusinessException("Puedes guardar hasta " + MAXIMO + " paradas favoritas");
        ParadaFavorita e = new ParadaFavorita();
        mapper.aplicar(dto, e);
        e.setUsuarioId(usuarioId);
        validarParada(e.getParadaId());
        return mapper.toDto(repository.save(e));
    }

    @Override
    public void quitarParada(Long usuarioId, Long paradaId) {
        repository.findByUsuarioIdAndParadaId(usuarioId, paradaId).ifPresent(repository::delete);
    }

    @Transactional(readOnly = true)
    @Override
    public List<ParadaFavoritaDto> listar() {
        return repository.findAll(Sort.by(Sort.Direction.DESC, "creadoEn")).stream().map(mapper::toDto).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public ParadaFavoritaDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public ParadaFavoritaDto crear(ParadaFavoritaDto dto) {
        if (dto.usuarioId() == null) throw new BusinessException("Indica el usuario de la favorita");
        return agregar(dto.usuarioId(), dto);
    }

    @Override
    public ParadaFavoritaDto actualizar(Long id, ParadaFavoritaDto dto) {
        ParadaFavorita e = buscar(id);
        mapper.aplicar(dto, e);
        validarParada(e.getParadaId());
        actividad.registrar("Favorita actualizada: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        repository.delete(buscar(id));
        actividad.registrar("Favorita eliminada: #" + id, "danger");
    }

    private void validarParada(Long paradaId) {
        if (paradaId == null || !paradas.existsById(paradaId)) throw new ResourceNotFoundException("Parada", paradaId);
    }

    private ParadaFavorita buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Favorita", id));
    }
}
