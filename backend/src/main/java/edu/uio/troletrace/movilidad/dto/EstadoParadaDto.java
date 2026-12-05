package edu.uio.troletrace.movilidad.dto;

/**
 * Estado de una parada en un instante: personas esperando, ocupación, nivel, tiempos y carga estimada del
 * trolebús que llega (en el sentido hacia el destino consultado).
 * fuente: TIEMPO_REAL (lectura de los últimos 20 min) | SIMULADO | HISTORICO_REAL (promedio de conteos reales de la misma hora) | HISTORICO (modelo) | SIN_SERVICIO.
 */
public record EstadoParadaDto(Long paradaId, String codigo, String nombre, int orden, String tipo, String sector,
                              double latitud, double longitud, double km, int capacidad, String conexiones,
                              int personas, int ocupacionPct, String nivel, String fuente,
                              double minutosEspera, double minutosAlDestino, int cargaUnidadPct) {
}
