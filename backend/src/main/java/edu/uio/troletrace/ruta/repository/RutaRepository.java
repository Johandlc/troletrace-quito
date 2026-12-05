package edu.uio.troletrace.ruta.repository;

import edu.uio.troletrace.ruta.model.Ruta;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Acceso a datos de Ruta en PostgreSQL (tabla "ruta").
 * Spring Data JPA genera la implementación a partir de los nombres de los métodos.
 * SOLID (D): los servicios dependen de esta interfaz, no de una clase concreta.
 */
public interface RutaRepository extends JpaRepository<Ruta, Long> {

    Optional<Ruta> findByCodigoIgnoreCase(String codigo);
}
