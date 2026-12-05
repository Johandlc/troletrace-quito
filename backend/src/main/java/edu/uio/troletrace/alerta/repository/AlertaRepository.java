package edu.uio.troletrace.alerta.repository;

import edu.uio.troletrace.alerta.model.Alerta;

import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Acceso a datos de Alerta en PostgreSQL (tabla "alerta").
 * Spring Data JPA genera la implementación a partir de los nombres de los métodos.
 * SOLID (D): los servicios dependen de esta interfaz, no de una clase concreta.
 */
public interface AlertaRepository extends JpaRepository<Alerta, Long> {

    long countByAtendidaFalse();
}
