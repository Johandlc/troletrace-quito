package edu.uio.troletrace.parada.repository;

import edu.uio.troletrace.parada.model.Parada;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Acceso a datos de Parada en PostgreSQL (tabla "parada").
 * Spring Data JPA genera la implementación a partir de los nombres de los métodos.
 * SOLID (D): los servicios dependen de esta interfaz, no de una clase concreta.
 */
public interface ParadaRepository extends JpaRepository<Parada, Long> {

    Optional<Parada> findByCodigoIgnoreCase(String codigo);

    List<Parada> findByActivaTrueOrderByOrdenAsc();

    List<Parada> findAllByOrderByOrdenAsc();
}
