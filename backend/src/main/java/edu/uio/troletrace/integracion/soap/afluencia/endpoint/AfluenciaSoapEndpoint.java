package edu.uio.troletrace.integracion.soap.afluencia.endpoint;

import edu.uio.troletrace.integracion.soap.afluencia.exception.SoapFaultException;
import edu.uio.troletrace.integracion.soap.afluencia.request.RegistrarAfluenciaRequest;
import edu.uio.troletrace.integracion.soap.afluencia.response.ConsultarParadaResponse;
import edu.uio.troletrace.integracion.soap.afluencia.response.RegistrarAfluenciaResponse;
import edu.uio.troletrace.integracion.soap.afluencia.service.AfluenciaSoapService;
import edu.uio.troletrace.integracion.soap.comun.SoapXml;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import edu.uio.troletrace.integracion.soap.afluencia.service.ContratoSoap;
import edu.uio.troletrace.integracion.soap.afluencia.service.ProcesadorLoteSoap;
import edu.uio.troletrace.usuario.service.SesionActual;
import java.util.HashSet;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.w3c.dom.Node;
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
 *   POST /ws/afluencia       → RegistrarAfluencia | RegistrarAfluenciaLote | ConsultarParada, o soap:Fault
 *
 * Flujo: lee el sobre con un parser endurecido (anti-XXE) → valida el contenido del Body contra el XSD
 * del WSDL → traduce a objetos Java → AfluenciaSoapService → arma el XML de respuesta.
 * Seguridad (SeguridadConfig): exige usuario ADMIN (sesión o HTTP Basic).
 * Implementado con JAXP del JDK (sin generar clases JAXB), igual que el cliente SOAP de EcoTrace.
 */
@RestController
@RequestMapping("/ws/afluencia")
public class AfluenciaSoapEndpoint {

    public static final String NS = ContratoSoap.NS;
    private static final MediaType XML = new MediaType("text", "xml", StandardCharsets.UTF_8);
    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    private static final Logger log = LoggerFactory.getLogger(AfluenciaSoapEndpoint.class);

    private final AfluenciaSoapService service;
    private final ContratoSoap contrato;
    private final ProcesadorLoteSoap lotes;
    private final SesionActual sesion;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;

    public AfluenciaSoapEndpoint(AfluenciaSoapService service, ContratoSoap contrato, ProcesadorLoteSoap lotes, SesionActual sesion,
                                 JdbcTemplate jdbc, PlatformTransactionManager tm) {
        this.service = service;
        this.contrato = contrato;
        this.lotes = lotes;
        this.sesion = sesion;
        this.jdbc = jdbc;
        this.tx = new TransactionTemplate(tm);
    }

    @GetMapping
    public ResponseEntity<String> wsdl(HttpServletRequest request) {
        return ResponseEntity.ok().contentType(XML)
                .body(contrato.wsdl().replace("http://localhost:8080/ws/afluencia", request.getRequestURL().toString()));
    }

    @PostMapping(consumes = {"text/xml", "application/soap+xml", "application/xml"})
    public ResponseEntity<String> invocar(@RequestBody String sobre, Authentication auth) {
        Element op;
        try {
            op = SoapXml.contenidoBody(SoapXml.leer(sobre));
            contrato.validar(op);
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
                case "RegistrarAfluenciaLoteRequest" -> ok(registrarLote(op, auth));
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

    /**
     * Lote de hasta 1 000 lecturas: se guarda como una carga (carga_datos, tipo SOAP). Cada registro malo se rechaza
     * con su motivo (carga_error) y los demás se guardan; la respuesta trae los conteos y hasta 100 rechazos.
     */
    private String registrarLote(Element op, Authentication auth) {
        int recibidos = 0;
        for (Node n = op.getFirstChild(); n != null; n = n.getNextSibling()) if (n.getNodeType() == Node.ELEMENT_NODE) recibidos++;
        final int total = recibidos;
        Long usuarioId = auth == null ? null : sesion.usuarioId(auth);
        long t0 = System.currentTimeMillis();
        long cargaId = tx.execute(s -> jdbc.queryForObject(
                "INSERT INTO carga_datos (tipo, solicitados, estado, usuario_id, iniciado_en, creado_en, actualizado_en) "
                        + "VALUES ('SOAP', ?, 'EN_PROCESO', ?, now(), now(), now()) RETURNING id", Long.class, total, usuarioId));
        ProcesadorLoteSoap.Resultado res;
        try {
            res = tx.execute(s -> {
                ProcesadorLoteSoap.Resultado r = lotes.procesar(op, cargaId, 1, null, new HashSet<>());
                lotes.abrirAlertas(cargaId);
                return r;
            });
        } catch (RuntimeException e) {
            tx.executeWithoutResult(s -> jdbc.update("UPDATE carga_datos SET estado = 'FALLIDA', mensaje = ?, terminado_en = now(), duracion_ms = ? WHERE id = ?",
                    "El lote no se pudo guardar: " + e.getMessage(), System.currentTimeMillis() - t0, cargaId));
            throw e;
        }
        String estado = res.rechazados() > 0 ? "CON_ERRORES" : "COMPLETADA";
        tx.executeWithoutResult(s -> jdbc.update("UPDATE carga_datos SET estado = ?, mensaje = ?, terminado_en = now(), duracion_ms = ? WHERE id = ?",
                estado, res.guardados() + " registros guardados y " + res.rechazados() + " rechazados", System.currentTimeMillis() - t0, cargaId));
        StringBuilder sb = new StringBuilder("<RegistrarAfluenciaLoteResponse xmlns=\"" + NS + "\">")
                .append(el("idCarga", cargaId)).append(el("recibidos", res.recibidos()))
                .append(el("guardados", res.guardados())).append(el("rechazados", res.rechazados()));
        res.rechazos().stream().limit(100).forEach(x -> sb.append("<rechazo>").append(el("fila", x.fila())).append(el("codigo", x.codigo()))
                .append(el("mensaje", x.mensaje())).append("</rechazo>"));
        return sb.append("</RegistrarAfluenciaLoteResponse>").toString();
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
