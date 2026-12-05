package edu.uio.troletrace.clima.repository;

import edu.uio.troletrace.clima.model.LecturaClima;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Acceso a datos de LecturaClima en PostgreSQL (tabla "lectura_clima").
 * Spring Data JPA genera la implementación a partir de los nombres de los métodos.
 * SOLID (D): los servicios dependen de esta interfaz, no de una clase concreta.
 */
public interface LecturaClimaRepository extends JpaRepository<LecturaClima, Long> {

    Optional<LecturaClima> findFirstByOrderByRegistradoEnDesc();
}
