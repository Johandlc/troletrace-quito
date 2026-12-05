package edu.uio.troletrace.movilidad.dto;

/** Indicadores del tablero principal. */
public record ResumenDto(long registrosAfluencia, int paradasActivas, int rutasActivas, long unidadesOperativas,
                         long alertasPendientes, int personasEsperando, String paradaMasCongestionada,
                         int ocupacionMaximaPct, String clima, Double temperatura, Long ultimaSimulacionId) {
}
