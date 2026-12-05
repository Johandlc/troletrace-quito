package edu.uio.troletrace.integracion.externa.dto;

import java.util.List;

/** Resultado de traer datos de una API externa: cuántos llegaron, cuántos se guardaron y por qué se rechazaron otros. */
public record ResultadoSincronizacionDto(String fuente, int recibidos, int guardados, int rechazados, List<String> errores,
                                         long duracionMs) {
}
