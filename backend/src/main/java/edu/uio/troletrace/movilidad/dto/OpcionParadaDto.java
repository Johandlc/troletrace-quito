package edu.uio.troletrace.movilidad.dto;

/** Una parada candidata para abordar, con todos los tiempos y la comodidad estimada. */
public record OpcionParadaDto(EstadoParadaDto parada, int metrosCaminando, double minutosCaminata,
                              double minutosEspera, double minutosViaje, double minutosTotales,
                              double costo, int comodidad, String sentido, String explicacion) {
}
