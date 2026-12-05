package edu.uio.troletrace.movilidad.dto;

import java.util.List;

/** Respuesta del planificador: la mejor parada, las alternativas y un resumen en lenguaje natural. */
public record RecomendacionDto(String origen, String destino, String hora, boolean lluvia,
                               OpcionParadaDto mejor, List<OpcionParadaDto> alternativas, String resumen) {
}
