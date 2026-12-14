package edu.uio.troletrace.eventos;

/**
 * Evento interno: llegaron datos nuevos de afluencia (CRUD, conteo en campo, SOAP, sensores o simulación).
 * EventosService lo reenvía a los navegadores conectados por Server-Sent Events después del commit.
 *
 * @param tipo      "afluencia" o "simulacion"
 * @param paradaId  parada afectada (null si son varias)
 * @param registros cuántos registros llegaron
 * @param fuente    MANUAL, SOAP, API_EXTERNA, SIMULACION o MODELO
 */
public record DatosActualizadosEvent(String tipo, Long paradaId, int registros, String fuente) {
}
