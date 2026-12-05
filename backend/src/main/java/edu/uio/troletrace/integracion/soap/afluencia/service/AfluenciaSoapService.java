package edu.uio.troletrace.integracion.soap.afluencia.service;

import edu.uio.troletrace.integracion.soap.afluencia.request.RegistrarAfluenciaRequest;
import edu.uio.troletrace.integracion.soap.afluencia.response.ConsultarParadaResponse;
import edu.uio.troletrace.integracion.soap.afluencia.response.RegistrarAfluenciaResponse;

/**
 * Lógica de las operaciones SOAP (independiente del XML: SOLID S).
 * Conexión: AfluenciaSoapEndpoint traduce XML ↔ estos objetos y llama a esta interfaz.
 */
public interface AfluenciaSoapService {

    RegistrarAfluenciaResponse registrar(RegistrarAfluenciaRequest request);

    ConsultarParadaResponse consultar(String codigoParada);
}
