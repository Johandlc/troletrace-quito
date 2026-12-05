package edu.uio.troletrace.shared.enums;

/**
 * Nivel de ocupación de una parada (personas esperando / capacidad de la parada).
 * La UI usa el mismo corte para colorear: BAJA (azul), MEDIA (amarillo), ALTA (naranja), CRITICA (rojo).
 */
public enum NivelOcupacion {
    BAJA, MEDIA, ALTA, CRITICA;

    public static NivelOcupacion de(double porcentaje) {
        if (porcentaje < 40) return BAJA;
        if (porcentaje < 70) return MEDIA;
        if (porcentaje < 100) return ALTA;
        return CRITICA;
    }
}
