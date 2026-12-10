package edu.uio.troletrace.carga.dto;

/** Un registro rechazado: fila dentro de la carga, parada que traía, código del error y explicación. */
public record CargaErrorDto(Long id, Long cargaId, Integer fila, String codigoParada, Long paradaId, String codigo, String mensaje, Long creadoEn) {
}
