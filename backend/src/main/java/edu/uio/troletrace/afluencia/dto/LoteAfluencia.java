package edu.uio.troletrace.afluencia.dto;

import java.time.Instant;
import java.util.List;

/** Tipos de una carga masiva de afluencia (lotes que llegan por SOAP desde el sistema externo). */
public final class LoteAfluencia {

    private LoteAfluencia() {
    }

    /**
     * Una fila del lote ya leída del XML. Si errorCodigo no es null, la fila venía mal formada
     * (campo vacío, número o fecha mal escritos) y se rechaza sin llegar a las reglas de negocio.
     */
    public record Fila(int linea, String codigoParada, Instant fecha, Integer personas, Integer ingresos, Integer salidas,
                       String sentido, String errorCodigo, String errorMensaje) {

        public static Fila mala(int linea, String codigoParada, String codigo, String mensaje) {
            return new Fila(linea, codigoParada, null, null, null, null, null, codigo, mensaje);
        }
    }

    /** Fila que no entró, con su número de línea del CSV y el motivo. */
    public record Rechazo(int linea, String codigoParada, Long paradaId, String codigo, String mensaje) {
    }

    /** Resultado de un lote: insertadas, duplicadas (ya existían) y rechazadas. */
    public record Resultado(int recibidas, int insertadas, int duplicadas, int rechazadas, List<Rechazo> rechazos, List<Rechazo> duplicados) {
    }
}
