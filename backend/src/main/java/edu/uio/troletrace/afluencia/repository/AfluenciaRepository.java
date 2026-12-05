package edu.uio.troletrace.afluencia.repository;

import edu.uio.troletrace.afluencia.model.Afluencia;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Acceso a datos de Afluencia en PostgreSQL (tabla "afluencia").
 * Spring Data JPA genera la implementación a partir de los nombres de los métodos.
 * SOLID (D): los servicios dependen de esta interfaz, no de una clase concreta.
 */
public interface AfluenciaRepository extends JpaRepository<Afluencia, Long> {

    Page<Afluencia> findByParadaId(Long paradaId, Pageable pageable);

    Page<Afluencia> findByFuente(String fuente, Pageable pageable);

    Page<Afluencia> findByParadaIdAndFuente(Long paradaId, String fuente, Pageable pageable);

    boolean existsByParadaIdAndRegistradoEnAndFuente(Long paradaId, Instant registradoEn, String fuente);
}
