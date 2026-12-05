package edu.uio.troletrace.movilidad.dto;

import java.util.List;

/** Fotografía del corredor completo: estado de cada parada, clima y totales. */
public record EstadoCorredorDto(long instante, String hora, Long destinoId, String destino, boolean lluvia,
                                String clima, Double temperatura, int personasEsperando, int paradasCriticas,
                                List<EstadoParadaDto> paradas) {
}
