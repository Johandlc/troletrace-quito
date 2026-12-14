package edu.uio.troletrace.estres.service;

import edu.uio.troletrace.estres.dto.FinalizarEstresRequest;
import edu.uio.troletrace.estres.dto.PruebaEstresDto;
import edu.uio.troletrace.estres.dto.RegistroEstresRequest;
import java.util.List;

/**
 * Prueba de estrés con datos válidos: el navegador envía 2 000, 5 000 o 10 000 lecturas, una por petición y
 * varias a la vez, y el servidor valida y guarda cada una como lo haría con un contador real.
 */
public interface EstresService {

    /** Cantidades permitidas. */
    List<Integer> CANTIDADES = List.of(2000, 5000, 10000);

    PruebaEstresDto iniciar(int cantidad, int concurrencia, Long usuarioId);

    /** Resultado de una lectura: el id en afluencia si se guardó, o el código y el motivo si se rechazó. */
    record Resultado(Long afluenciaId, String codigo, String mensaje) {
        public boolean guardado() {
            return afluenciaId != null;
        }
    }

    /** Valida y guarda una lectura. Una lectura que no cumple queda en carga_error con su motivo. */
    Resultado registrar(long pruebaId, RegistroEstresRequest r);

    /** Cierra la prueba: cuenta en PostgreSQL lo que quedó guardado y guarda las métricas del navegador. */
    PruebaEstresDto finalizar(long pruebaId, FinalizarEstresRequest metricas);

    List<PruebaEstresDto> listar();

    PruebaEstresDto obtener(long pruebaId);

    /** Borra la prueba y, en cascada, sus lecturas, rechazos, alertas y métricas. */
    void eliminar(long pruebaId);
}
