package edu.uio.troletrace.estres.dto;

import java.util.Map;

/**
 * Resultado de una prueba de estrés: la carga (carga_datos) más sus métricas (prueba_estres).
 * verificadosBd = lecturas que de verdad quedaron en afluencia con esta carga (contadas con SQL al finalizar).
 */
public record PruebaEstresDto(
        Long id,
        Integer solicitados,
        Integer guardados,
        Integer rechazados,
        String estado,
        String mensaje,
        Long iniciadoEn,
        Long terminadoEn,
        Integer concurrencia,
        Integer peticionesOk,
        Integer peticionesFallidas,
        Long duracionMs,
        Double peticionesPorSeg,
        Double latenciaPromedioMs,
        Double latenciaP50Ms,
        Double latenciaP95Ms,
        Double latenciaP99Ms,
        Double latenciaMaxMs,
        Double servidorPromedioMs,
        String erroresHttp,
        Integer verificadosBd,
        Integer diasCubiertos,
        Integer paradasCubiertas,
        Map<String, Long> rechazosPorCodigo) {
}
