package edu.uio.troletrace.integracion.soap.afluencia.request;

import java.time.Instant;

/** Datos de la operación SOAP RegistrarAfluencia ya leídos del XML (validado contra el XSD del WSDL). */
public record RegistrarAfluenciaRequest(String codigoParada, Instant fechaHora, int personasEspera, Integer ingresos,
                                        Integer salidas, String sentido) {
}
