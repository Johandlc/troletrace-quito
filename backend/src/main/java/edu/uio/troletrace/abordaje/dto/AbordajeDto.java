package edu.uio.troletrace.abordaje.dto;

import java.math.BigDecimal;

/** Salida de un abordaje: lo que quedó en las tablas abordaje, unidad y afluencia tras la transacción. */
public record AbordajeDto(Long id, Long unidadId, String unidad, Long paradaId, String parada, Long afluenciaId, Long usuarioId,
                          Integer suben, Integer bajan, Integer quedanEsperando, Integer ocupacionAntes, Integer ocupacionDespues,
                          Integer capacidadUnidad, BigDecimal tarifaCobrada, String sentido, Boolean alertaAbierta, Long registradoEn) {
}
