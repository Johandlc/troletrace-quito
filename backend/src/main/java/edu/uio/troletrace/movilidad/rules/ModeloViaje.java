package edu.uio.troletrace.movilidad.rules;

import edu.uio.troletrace.shared.enums.NivelOcupacion;

/**
 * Reglas de tiempo de viaje y comodidad (funciones puras, igual que en frontend/src/lib/modelo.js).
 *
 *  - Velocidad comercial base 25 km/h entre paradas (≈50 min para el circuito C2; Moovit indica ~48 min); en horas pico baja 20 %
 *    y con lluvia otro 10 %.
 *  - Cada parada intermedia suma ~0.28 min, más si la gente que espera es mucha (más tiempo de abordaje).
 *  - La espera es media frecuencia; si la parada está saturada (>100 %) quizá no subas al primer trolebús.
 */
public final class ModeloViaje {

    public static final double VELOCIDAD_BASE_KMH = 25.0;
    /** Frecuencia combinada de los circuitos que pasan por el corredor central (min). */
    public static final double FRECUENCIA_CORREDOR_MIN = 4.0;
    public static final int CAPACIDAD_UNIDAD = 180;
    /** Velocidad a pie en metros/minuto (≈4.8 km/h) y factor de rodeo por las calles. */
    public static final double CAMINATA_M_MIN = 80;
    public static final double FACTOR_RODEO = 1.25;

    private ModeloViaje() {
    }

    public static boolean esHoraPico(double minuto) {
        return (minuto >= 390 && minuto <= 540) || (minuto >= 990 && minuto <= 1170);
    }

    public static double velocidad(double minuto, boolean lluvia) {
        double v = VELOCIDAD_BASE_KMH;
        if (esHoraPico(minuto)) v *= 0.8;
        if (lluvia) v *= 0.9;
        return v;
    }

    /** Minutos a bordo entre dos paradas del corredor. */
    public static double minutosViaje(double kmOrigen, double kmDestino, int paradasIntermedias, double minuto,
                                      boolean lluvia, double ocupacionMediaPct) {
        double km = Math.abs(kmOrigen - kmDestino);
        double rodando = km / velocidad(minuto, lluvia) * 60;
        double detenciones = paradasIntermedias * 0.28 * (1 + Math.min(ocupacionMediaPct, 150) / 100 * 0.6);
        return rodando + detenciones;
    }

    /** Minutos de espera en la parada. */
    public static double minutosEspera(double ocupacionPct) {
        double espera = FRECUENCIA_CORREDOR_MIN / 2;
        if (ocupacionPct > 100) espera += FRECUENCIA_CORREDOR_MIN * (ocupacionPct - 100) / 100;
        return espera;
    }

    public static double minutosCaminata(double metros) {
        return metros * FACTOR_RODEO / CAMINATA_M_MIN;
    }

    public static double porcentaje(int personas, int capacidad) {
        return capacidad <= 0 ? 0 : personas * 100.0 / capacidad;
    }

    public static NivelOcupacion nivel(double porcentaje) {
        return NivelOcupacion.de(porcentaje);
    }

    /**
     * Costo para elegir parada (menor es mejor): tiempo total + penalización por incomodidad.
     * Cada punto de ocupación de la parada vale 0.12 min y cada punto de carga del trolebús 0.08 min.
     */
    public static double costo(double minutosTotales, double ocupacionParadaPct, double cargaUnidadPct) {
        return minutosTotales + 0.12 * Math.min(ocupacionParadaPct, 200) + 0.08 * Math.min(cargaUnidadPct, 160);
    }
}
