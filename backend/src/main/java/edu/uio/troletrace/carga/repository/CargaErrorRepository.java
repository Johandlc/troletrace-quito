package edu.uio.troletrace.carga.repository;

import edu.uio.troletrace.carga.model.CargaError;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CargaErrorRepository extends JpaRepository<CargaError, Long> {
    Page<CargaError> findByCargaIdOrderByFilaAsc(Long cargaId, Pageable pageable);
    Page<CargaError> findByCargaIdAndCodigoOrderByFilaAsc(Long cargaId, String codigo, Pageable pageable);
    long countByCargaId(Long cargaId);

    /** [codigo, cantidad] de los rechazos de una carga. */
    @Query("select e.codigo, count(e) from CargaError e where e.cargaId = ?1 group by e.codigo order by count(e) desc")
    List<Object[]> contarPorCodigo(Long cargaId);
}
