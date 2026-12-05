package edu.uio.troletrace.integracion.externa.sensores.dto;

import java.util.List;

/** Respuesta completa de GET {base}/conteos de la API externa de sensores. */
public record RespuestaSensoresDto(String provider, String generatedAt, List<ConteoSensorDto> readings) {
}
