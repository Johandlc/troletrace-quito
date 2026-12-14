package edu.uio.troletrace.estres.rules;

import edu.uio.troletrace.afluencia.rules.ReglasAfluencia;
import edu.uio.troletrace.parada.model.Parada;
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
     * @param parada      parada (existente y activa) de la lectura
     */
    public static Motivo validar(Parada parada, Instant fecha, Instant ahora, Integer personas, Integer ingresos, Integer salidas, String sentido) {
        if (fecha == null) return new Motivo("FECHA_INVALIDA", "Falta la fecha y hora de la lectura");
        if (fecha.isAfter(ahora.plusSeconds(300))) return new Motivo("FECHA_FUTURA", "La lectura tiene una fecha en el futuro");
        if (sentido == null) return new Motivo("SENTIDO_INVALIDO", "Falta el sentido (SN o NS)");
        if (ingresos == null || salidas == null) return new Motivo("CONTEO_INVALIDO", "Faltan ingresos o salidas");
        if (fecha.isBefore(ahora.minusSeconds(DIAS_ATRAS_MAX * 86_400L)))
            return new Motivo("FECHA_ANTIGUA", "La lectura tiene más de " + DIAS_ATRAS_MAX / 7 + " semanas");
        ZonedDateTime z = fecha.atZone(QUITO);
        TipoDia t = tipoDia(z.getDayOfWeek());
        LocalTime h = z.toLocalTime();
        if (h.isBefore(apertura(t)) || !h.isBefore(cierre(t)))
            return new Motivo("FUERA_DE_HORARIO", "A las " + h.withNano(0) + " el Trolebús no opera (" + apertura(t) + "–" + cierre(t) + ")");
        // el resto (rango de personas según la parada, ingresos, salidas, sentido) es la regla común de cualquier lectura
        ReglasAfluencia.Motivo comun = ReglasAfluencia.validar(parada, parada.getCodigo(), fecha, personas, ingresos, salidas, sentido, ahora);
        return comun == null ? null : new Motivo(comun.codigo(), comun.mensaje());
    }
}
