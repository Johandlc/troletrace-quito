package edu.uio.troletrace.integracion.externa.sensores.dto;

/**
 * Lectura tal como la entrega la API externa de sensores (contrato del proveedor, en inglés):
 * station = código de parada, ts = ISO-8601, waiting = personas esperando, boardings/alightings,
 * direction = northbound | southbound.
 */
public record ConteoSensorDto(String sensorId, String station, String ts, Integer waiting, Integer boardings,
                              Integer alightings, String direction) {
}
