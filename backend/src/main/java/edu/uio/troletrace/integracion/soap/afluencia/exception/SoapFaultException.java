package edu.uio.troletrace.integracion.soap.afluencia.exception;

/**
 * Error de negocio que el endpoint SOAP devuelve como soap:Fault con detalle ErrorTrolebus.
 * cliente=true → faultcode soap:Client (la petición está mal); false → soap:Server.
 */
public class SoapFaultException extends RuntimeException {

    private final String codigo;
    private final boolean cliente;

    public SoapFaultException(String codigo, String mensaje, boolean cliente) {
        super(mensaje);
        this.codigo = codigo;
        this.cliente = cliente;
    }

    public String codigo() {
        return codigo;
    }

    public boolean cliente() {
        return cliente;
    }
}
