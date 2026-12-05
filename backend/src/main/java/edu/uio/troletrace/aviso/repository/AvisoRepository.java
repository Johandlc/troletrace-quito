package edu.uio.troletrace.aviso.repository;

import edu.uio.troletrace.aviso.model.Aviso;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AvisoRepository extends JpaRepository<Aviso, Long> {
    List<Aviso> findByUsuarioIdOrderByCreadoEnAsc(Long usuarioId);
    Optional<Aviso> findByIdAndUsuarioId(Long id, Long usuarioId);
    List<Aviso> findByActivoTrue();
}
