package edu.uio.troletrace.afluencia.rules;

import edu.uio.troletrace.parada.model.Parada;
import java.time.Instant;

/**
 * Reglas de negocio de UNA lectura de afluencia, en un solo lugar.
 * Las usan por igual el alta REST (AfluenciaServiceImpl.crear), las cargas SOAP del sistema externo
 * (AfluenciaServiceImpl.guardarLote) y la prueba de estrés (ReglasAforo): no se duplican reglas.
 * Función pura: devuelve null si la lectura cumple, o el motivo (código + mensaje) si no.
 */
public final class ReglasAfluencia {

    public static final int MAXIMO_CONTEO = 5000;

    public record Motivo(String codigo, String mensaje) {
    }

    private ReglasAfluencia() {
    }

    public static int maximoPersonas(Parada p) {
        return Math.min(MAXIMO_CONTEO, p.getCapacidad() * 2);
    }

    public static Motivo validar(Parada p, String codigoParada, Instant fecha, Integer personas, Integer ingresos, Integer salidas,
                                 String sentido, Instant ahora) {
        if (p == null) return new Motivo("PARADA_DESCONOCIDA", "No existe la parada '" + codigoParada + "'");
        if (!Boolean.TRUE.equals(p.getActiva())) return new Motivo("PARADA_INACTIVA", "La parada " + p.getNombre() + " está fuera de servicio");
        if (fecha == null) return new Motivo("FECHA_INVALIDA", "Falta la fecha y hora de la lectura");
        if (fecha.isAfter(ahora.plusSeconds(300))) return new Motivo("FECHA_FUTURA", "La fecha de la lectura está en el futuro");
        int max = maximoPersonas(p);
        if (personas == null || personas < 0 || personas > max)
            return new Motivo("PERSONAS_FUERA_DE_RANGO", "Personas esperando = " + personas + " (en " + p.getNombre() + " debe estar entre 0 y " + max + ")");
        if (ingresos != null && (ingresos < 0 || ingresos > MAXIMO_CONTEO) || salidas != null && (salidas < 0 || salidas > MAXIMO_CONTEO))
            return new Motivo("CONTEO_INVALIDO", "Ingresos y salidas deben estar entre 0 y " + MAXIMO_CONTEO);
        if (sentido != null && !"SN".equals(sentido) && !"NS".equals(sentido))
            return new Motivo("SENTIDO_INVALIDO", "Sentido '" + sentido + "' (debe ser SN o NS)");
        return null;
    }
}
