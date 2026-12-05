package edu.uio.troletrace.simulacion.dto;

import java.util.List;

/** Resultado de ejecutar una simulación: el lote guardado, sus estadísticas y los picos por parada. */
public record ResultadoSimulacionDto(SimulacionDto simulacion, int alertasGeneradas, double promedioPersonas,
                                     int maximoPersonas, List<PicoParadaDto> picos) {

    /** Mayor ocupación alcanzada en una parada y a qué hora (HH:mm, hora de Quito). */
    public record PicoParadaDto(Long paradaId, String parada, int personas, int ocupacionPct, String hora) {
    }
}
