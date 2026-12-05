package edu.uio.troletrace.simulacion.rules;

/**
 * Modelo de demanda del corredor Trolebús: cuántas personas esperan en una parada a una hora del día.
 *
 * Supuestos (calibrables, no son datos oficiales):
 *  - Hora pico de la mañana (~07:15): la gente sale del SUR hacia el centro y el norte (sentido S→N).
 *  - Hora pico de la tarde (~18:15): regresa desde el NORTE y el CENTRO hacia el sur (sentido N→S).
 *  - Mediodía: el Centro Histórico tiene un repunte (~13:00).
 *  - Terminales y estaciones de integración (El Labrador, El Recreo, Morán Valverde, Quitumbe) concentran más gente.
 *
 * Es una función pura (sin Spring): la usan la simulación, el simulador de la API externa de sensores
 * y el servicio de movilidad. La misma fórmula está en frontend/src/lib/modelo.js para el modo local.
 * SOLID (S): sólo conoce la curva de demanda; no sabe de base de datos ni de HTTP.
 */
public final class ModeloDemanda {

    /** Inicio y fin del servicio en minutos desde la medianoche (05:30 – 23:00). */
    public static final int INICIO_SERVICIO = 5 * 60 + 30;
    public static final int FIN_SERVICIO = 23 * 60;

    private ModeloDemanda() {
    }

    /** Intensidad relativa (0 – ~1.2) para un sector, tipo de parada y minuto del día. */
    public static double intensidad(String sector, String tipo, double minuto) {
        if (minuto < INICIO_SERVICIO || minuto > FIN_SERVICIO) return 0;
        double manana = campana(minuto, 7 * 60 + 15, 55);
        double tarde = campana(minuto, 18 * 60 + 15, 70);
        double almuerzo = campana(minuto, 13 * 60, 60);
        double base = 0.10;
        double v = switch (sector) {
            case "SUR" -> base + 1.00 * manana + 0.35 * tarde + 0.12 * almuerzo;
            case "CENTRO" -> base + 0.62 * manana + 0.85 * tarde + 0.32 * almuerzo;
            default -> base + 0.38 * manana + 1.00 * tarde + 0.15 * almuerzo; // NORTE
        };
        double factorTipo = switch (tipo) {
            case "TERMINAL" -> 1.12;
            case "ESTACION" -> 1.05;
            default -> 1.0;
        };
        return v * factorTipo;
    }

    /** Sentido predominante: S→N en la mañana, N→S en la tarde. */
    public static String sentido(String sector, double minuto, double azar) {
        double probSN = minuto < 12 * 60 ? ("NORTE".equals(sector) ? 0.45 : 0.78) : ("SUR".equals(sector) ? 0.55 : 0.28);
        return azar < probSN ? "SN" : "NS";
    }

    /** Personas esperando: 0.72 × capacidad × intensidad × lluvia × ruido log-normal (σ≈0.18). */
    public static int personas(int capacidad, String sector, String tipo, double minuto, double factorLluvia, double normal) {
        double ruido = Math.exp(0.18 * normal - 0.016);
        return (int) Math.max(0, Math.round(capacidad * 0.72 * intensidad(sector, tipo, minuto) * factorLluvia * ruido));
    }

    private static double campana(double x, double centro, double sigma) {
        double z = (x - centro) / sigma;
        return Math.exp(-0.5 * z * z);
    }
}
