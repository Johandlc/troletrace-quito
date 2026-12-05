package edu.uio.troletrace.favorita.repository;

import edu.uio.troletrace.favorita.model.ParadaFavorita;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ParadaFavoritaRepository extends JpaRepository<ParadaFavorita, Long> {
    List<ParadaFavorita> findByUsuarioIdOrderByCreadoEnAsc(Long usuarioId);
    Optional<ParadaFavorita> findByUsuarioIdAndParadaId(Long usuarioId, Long paradaId);
    long countByUsuarioId(Long usuarioId);
}
