package edu.uio.troletrace.integracion.soap.afluencia.endpoint;

import edu.uio.troletrace.integracion.soap.afluencia.exception.SoapFaultException;
import edu.uio.troletrace.integracion.soap.afluencia.request.RegistrarAfluenciaRequest;
import edu.uio.troletrace.integracion.soap.afluencia.response.ConsultarParadaResponse;
import edu.uio.troletrace.integracion.soap.afluencia.response.RegistrarAfluenciaResponse;
import edu.uio.troletrace.integracion.soap.afluencia.service.AfluenciaSoapService;
import edu.uio.troletrace.integracion.soap.comun.SoapXml;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import javax.xml.transform.dom.DOMSource;
import javax.xml.validation.Schema;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.w3c.dom.Element;
import org.xml.sax.SAXException;

/**
 * Endpoint SOAP 1.1 (document/literal) para INTRODUCIR datos de afluencia — contrato en resources/wsdl/afluencia-trolebus.wsdl.
 *
 *   GET  /ws/afluencia?wsdl  → WSDL (con la dirección del servidor actual)
 *   POST /ws/afluencia       → RegistrarAfluencia | ConsultarParada, o soap:Fault
 *
 * Flujo: lee el sobre con un parser endurecido (anti-XXE) → valida el contenido del Body contra el XSD
 * del WSDL → traduce a objetos Java → AfluenciaSoapService → arma el XML de respuesta.
 * Seguridad (SeguridadConfig): exige usuario ADMIN (sesión o HTTP Basic).
 * Implementado con JAXP del JDK (sin generar clases JAXB), igual que el cliente SOAP de EcoTrace.
 */
@RestController
@RequestMapping("/ws/afluencia")
public class AfluenciaSoapEndpoint {

    public static final String NS = "urn:troletrace:afluencia:v1";
    private static final String WSDL = "wsdl/afluencia-trolebus.wsdl";
    private static final MediaType XML = new MediaType("text", "xml", StandardCharsets.UTF_8);
    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    private static final Logger log = LoggerFactory.getLogger(AfluenciaSoapEndpoint.class);

    private final AfluenciaSoapService service;
    private final String wsdl;
    private final Schema esquema;

    public AfluenciaSoapEndpoint(AfluenciaSoapService service) throws IOException, SAXException {
        this.service = service;
        try (InputStream in = new ClassPathResource(WSDL).getInputStream()) {
            this.wsdl = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
        try (InputStream in = new ClassPathResource(WSDL).getInputStream()) {
            this.esquema = SoapXml.esquemaDesdeWsdl(in);
        }
    }

    @GetMapping
    public ResponseEntity<String> wsdl(HttpServletRequest request) {
        return ResponseEntity.ok().contentType(XML)
                .body(wsdl.replace("http://localhost:8080/ws/afluencia", request.getRequestURL().toString()));
    }

    @PostMapping(consumes = {"text/xml", "application/soap+xml", "application/xml"})
    public ResponseEntity<String> invocar(@RequestBody String sobre) {
        Element op;
        try {
            op = SoapXml.contenidoBody(SoapXml.leer(sobre));
            esquema.newValidator().validate(new DOMSource(op));
        } catch (IOException | SAXException | IllegalArgumentException e) {
            return fault("soap:Client", "PETICION_INVALIDA", "La petición no cumple el contrato WSDL: " + e.getMessage());
        }
        if (!NS.equals(op.getNamespaceURI())) {
            return fault("soap:Client", "NAMESPACE_INVALIDO", "Se esperaba el namespace " + NS);
        }
        try {
            return switch (op.getLocalName()) {
                case "RegistrarAfluenciaRequest" -> ok(registrar(op));
                case "ConsultarParadaRequest" -> ok(consultar(op));
                default -> fault("soap:Client", "OPERACION_DESCONOCIDA", "Operación no soportada: " + op.getLocalName());
            };
        } catch (SoapFaultException e) {
            return fault(e.cliente() ? "soap:Client" : "soap:Server", e.codigo(), e.getMessage());
        } catch (RuntimeException e) {
            log.error("Error en el endpoint SOAP", e);
            return fault("soap:Server", "ERROR_INTERNO", "Error interno del servidor");
        }
    }

    private String registrar(Element op) {
        String fecha = SoapXml.texto(op, "fechaHora");
        RegistrarAfluenciaRequest r = new RegistrarAfluenciaRequest(
                SoapXml.texto(op, "codigoParada"),
                fecha == null ? null : instante(fecha),
                Integer.parseInt(SoapXml.texto(op, "personasEspera")),
                entero(SoapXml.texto(op, "ingresos")),
                entero(SoapXml.texto(op, "salidas")),
                SoapXml.texto(op, "sentido"));
        RegistrarAfluenciaResponse res = service.registrar(r);
        return "<RegistrarAfluenciaResponse xmlns=\"" + NS + "\">"
                + el("idRegistro", res.idRegistro()) + el("parada", res.parada()) + el("ocupacionPct", res.ocupacionPct())
                + el("nivel", res.nivel()) + el("alertaGenerada", res.alertaGenerada()) + el("mensaje", res.mensaje())
                + "</RegistrarAfluenciaResponse>";
    }

    private String consultar(Element op) {
        ConsultarParadaResponse res = service.consultar(SoapXml.texto(op, "codigoParada"));
        return "<ConsultarParadaResponse xmlns=\"" + NS + "\">"
                + el("codigoParada", res.codigoParada()) + el("nombre", res.nombre()) + el("personasEspera", res.personasEspera())
                + el("ocupacionPct", res.ocupacionPct()) + el("nivel", res.nivel())
                + el("minutosAlLabrador", res.minutosAlLabrador()) + el("fuente", res.fuente())
                + "</ConsultarParadaResponse>";
    }

    /** xs:dateTime admite fechas con o sin zona horaria; sin zona se asume hora de Quito. */
    private static Instant instante(String texto) {
        try {
            return OffsetDateTime.parse(texto).toInstant();
        } catch (DateTimeParseException e) {
            return LocalDateTime.parse(texto).atZone(QUITO).toInstant();
        }
    }

    private static Integer entero(String s) {
        return s == null ? null : Integer.valueOf(s);
    }

    private static String el(String nombre, Object valor) {
        return "<" + nombre + ">" + SoapXml.escapar(String.valueOf(valor)) + "</" + nombre + ">";
    }

    private static ResponseEntity<String> ok(String cuerpo) {
        return ResponseEntity.ok().contentType(XML).body(sobre(cuerpo));
    }

    private static String sobre(String cuerpo) {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?><soap:Envelope xmlns:soap=\"" + SoapXml.SOAP11 + "\"><soap:Body>"
                + cuerpo + "</soap:Body></soap:Envelope>";
    }

    /** SOAP 1.1: los Fault se responden con HTTP 500 y el detalle tipado del WSDL. */
    private static ResponseEntity<String> fault(String faultcode, String codigo, String mensaje) {
        String m = SoapXml.escapar(mensaje);
        String cuerpo = "<soap:Fault><faultcode>" + faultcode + "</faultcode><faultstring xml:lang=\"es\">" + m + "</faultstring>"
                + "<detail><ErrorTrolebus xmlns=\"" + NS + "\"><codigo>" + codigo + "</codigo><mensaje>" + m + "</mensaje></ErrorTrolebus></detail></soap:Fault>";
        return ResponseEntity.internalServerError().contentType(XML).body(sobre(cuerpo));
    }
}
