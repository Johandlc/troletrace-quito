package edu.uio.troletrace.estres.dto;

import java.util.Map;

/**
 * Métricas que midió el navegador al terminar de enviar: peticiones correctas y fallidas, tiempo total y
 * latencias (ms). El servidor las guarda junto con su propia verificación contra PostgreSQL.
 */
public record FinalizarEstresRequest(Integer peticionesOk, Integer peticionesFallidas, Long duracionMs,
                                     Double latenciaPromedioMs, Double latenciaP50Ms, Double latenciaP95Ms,
                                     Double latenciaP99Ms, Double latenciaMaxMs, Map<String, Integer> erroresHttp,
                                     Boolean cancelada) {
}
