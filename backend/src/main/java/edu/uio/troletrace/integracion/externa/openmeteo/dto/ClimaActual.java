package edu.uio.troletrace.integracion.externa.openmeteo.dto;

import java.time.Instant;

/** Clima actual de Quito según Open-Meteo (temperatura °C, precipitación mm, prob. de lluvia %, código WMO). */
public record ClimaActual(Instant instante, Double temperatura, Double precipitacion, Integer probabilidadLluvia,
                          Integer codigoTiempo, String descripcion) {
}
