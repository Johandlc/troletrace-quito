package edu.uio.troletrace.movilidad.dto;

import java.util.List;

/** Matriz paradas × horas (05 a 23) con la ocupación promedio en %, para el mapa de calor. */
public record MapaCalorDto(List<Integer> horas, List<Fila> filas) {

    public record Fila(Long paradaId, String nombre, int orden, List<Integer> ocupacionPct) {
    }
}
