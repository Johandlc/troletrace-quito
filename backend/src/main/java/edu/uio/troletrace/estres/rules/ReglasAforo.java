package edu.uio.troletrace.estres.rules;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;

/**
 * Reglas que debe cumplir una lectura de afluencia para considerarse válida en la prueba de estrés.
 * Las cifras de referencia son oficiales (Empresa de Pasajeros de Quito, balance publicado en diciembre de 2026):
 *  · horario del circuito C1 (El Recreo – El Labrador): L-V 05:00–22:00, sábado 06:00–21:00, domingo 06:00–20:00;
 *  · demanda promedio del Trolebús: 120 000 viajes en día laborable, 82 000 el sábado y 60 000 el domingo.
 * El generador del frontend (frontend/src/lib/estres.js) usa las mismas cifras; si cambian, cambiar ambos.
 * Función pura (sin Spring): devuelve null si la lectura cumple, o el código del motivo si no.
 */
public final class ReglasAforo {

    public static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    /** Lecturas de hasta 8 semanas atrás: es la ventana que usa la recomendación de paradas. */
    public static final int DIAS_ATRAS_MAX = 56;
    public static final int MAXIMO_CONTEO = 5000;

    public enum TipoDia { LABORABLE, SABADO, DOMINGO }

    public record Motivo(String codigo, String mensaje) {
    }

    private ReglasAforo() {
    }

    public static TipoDia tipoDia(DayOfWeek d) {
        return d == DayOfWeek.SATURDAY ? TipoDia.SABADO : d == DayOfWeek.SUNDAY ? TipoDia.DOMINGO : TipoDia.LABORABLE;
    }

    public static LocalTime apertura(TipoDia t) {
        return t == TipoDia.LABORABLE ? LocalTime.of(5, 0) : LocalTime.of(6, 0);
    }

    public static LocalTime cierre(TipoDia t) {
        return switch (t) {
            case LABORABLE -> LocalTime.of(22, 0);
            case SABADO -> LocalTime.of(21, 0);
            case DOMINGO -> LocalTime.of(20, 0);
        };
    }

    public static int demandaDiaria(TipoDia t) {
        return switch (t) {
            case LABORABLE -> 120_000;
            case SABADO -> 82_000;
            case DOMINGO -> 60_000;
        };
    }

    /**
     * @param fecha       instante de la lectura
     * @param ahora       instante actual (parámetro para poder probarlo)
     * @param capacidad   capacidad de la parada (personas)
     */
    public static Motivo validar(Instant fecha, Instant ahora, int capacidad, Integer personas, Integer ingresos, Integer salidas, String sentido) {
        if (fecha == null) return new Motivo("FECHA_INVALIDA", "Falta la fecha y hora de la lectura");
        if (fecha.isAfter(ahora.plusSeconds(300))) return new Motivo("FECHA_FUTURA", "La lectura tiene una fecha en el futuro");
        if (fecha.isBefore(ahora.minusSeconds(DIAS_ATRAS_MAX * 86_400L)))
            return new Motivo("FECHA_ANTIGUA", "La lectura tiene más de " + DIAS_ATRAS_MAX / 7 + " semanas");
        ZonedDateTime z = fecha.atZone(QUITO);
        TipoDia t = tipoDia(z.getDayOfWeek());
        LocalTime h = z.toLocalTime();
        if (h.isBefore(apertura(t)) || !h.isBefore(cierre(t)))
            return new Motivo("FUERA_DE_HORARIO", "A las " + h.withNano(0) + " el Trolebús no opera (" + apertura(t) + "–" + cierre(t) + ")");
        if (personas == null || personas < 0 || personas > Math.min(MAXIMO_CONTEO, capacidad * 2))
            return new Motivo("PERSONAS_FUERA_DE_RANGO", "personasEspera = " + personas + " (entre 0 y " + Math.min(MAXIMO_CONTEO, capacidad * 2) + " para esta parada)");
        if (ingresos == null || ingresos < 0 || ingresos > MAXIMO_CONTEO || salidas == null || salidas < 0 || salidas > MAXIMO_CONTEO)
            return new Motivo("CONTEO_INVALIDO", "Ingresos y salidas deben estar entre 0 y " + MAXIMO_CONTEO);
        if (!"SN".equals(sentido) && !"NS".equals(sentido)) return new Motivo("SENTIDO_INVALIDO", "sentido = '" + sentido + "' (debe ser SN o NS)");
        return null;
    }
}
