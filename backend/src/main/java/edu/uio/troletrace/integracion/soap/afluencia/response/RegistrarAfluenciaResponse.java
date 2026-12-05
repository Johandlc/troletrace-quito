package edu.uio.troletrace.integracion.soap.afluencia.response;

/** Respuesta de RegistrarAfluencia (se serializa a XML en AfluenciaSoapEndpoint). */
public record RegistrarAfluenciaResponse(long idRegistro, String parada, int ocupacionPct, String nivel,
                                         boolean alertaGenerada, String mensaje) {
}
