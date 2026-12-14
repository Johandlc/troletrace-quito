package edu.uio.troletrace.carga.dto;

import jakarta.validation.constraints.Size;
import java.util.Map;

/**
 * Resultado de una carga masiva. Lo que muestra la pantalla: cuántos se pidieron, cuántos se guardaron en
 * PostgreSQL, cuántos se rechazaron y por qué (erroresPorCodigo), el estado y, si falló, el mensaje.
 */
public record CargaDto(
        Long id,
        String tipo,
        Integer solicitados,
        Integer procesados,
        Integer guardados,
        Integer rechazados,
        Integer porcentajeErrores,
        String estado,
        @Size(max = 500) String mensaje,
        Long duracionMs,
        Long usuarioId,
        Long iniciadoEn,
        Long terminadoEn,
        Integer duplicados,
        String sistemaExterno,
        String archivo,
        Integer tamanoLote,
        Integer lotes,
        Map<String, Long> erroresPorCodigo) {
}
