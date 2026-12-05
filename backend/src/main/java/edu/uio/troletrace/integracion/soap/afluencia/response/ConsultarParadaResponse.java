package edu.uio.troletrace.integracion.soap.afluencia.response;

/** Respuesta de ConsultarParada (se serializa a XML en AfluenciaSoapEndpoint). */
public record ConsultarParadaResponse(String codigoParada, String nombre, int personasEspera, int ocupacionPct,
                                      String nivel, double minutosAlLabrador, String fuente) {
}
