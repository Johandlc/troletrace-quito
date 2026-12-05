package edu.uio.troletrace.unidad.repository;

import edu.uio.troletrace.unidad.model.Unidad;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Acceso a datos de Unidad en PostgreSQL (tabla "unidad").
 * Spring Data JPA genera la implementación a partir de los nombres de los métodos.
 * SOLID (D): los servicios dependen de esta interfaz, no de una clase concreta.
 */
public interface UnidadRepository extends JpaRepository<Unidad, Long> {

    Optional<Unidad> findByCodigoIgnoreCase(String codigo);

    long countByEstado(String estado);
}
