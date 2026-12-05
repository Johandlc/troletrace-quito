package edu.uio.troletrace.simulacion.dto;

/** Un punto de la serie de reproducción: minuto del día, parada y personas promedio en ese intervalo. */
public record PuntoSerieDto(int minuto, Long paradaId, int personas) {
}
