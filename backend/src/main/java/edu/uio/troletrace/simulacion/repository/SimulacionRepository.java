package edu.uio.troletrace.simulacion.repository;

import edu.uio.troletrace.simulacion.model.Simulacion;

import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Acceso a datos de Simulacion en PostgreSQL (tabla "simulacion").
 * Spring Data JPA genera la implementación a partir de los nombres de los métodos.
 * SOLID (D): los servicios dependen de esta interfaz, no de una clase concreta.
 */
public interface SimulacionRepository extends JpaRepository<Simulacion, Long> {
}
