package edu.uio.troletrace.carga.repository;

import edu.uio.troletrace.carga.model.CargaDatos;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CargaDatosRepository extends JpaRepository<CargaDatos, Long> {
    List<CargaDatos> findTop100ByOrderByIniciadoEnDesc();
    Optional<CargaDatos> findFirstByEstado(String estado);
    List<CargaDatos> findByEstado(String estado);
}
