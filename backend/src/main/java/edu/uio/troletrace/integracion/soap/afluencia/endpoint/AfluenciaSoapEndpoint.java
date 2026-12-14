package edu.uio.troletrace.integracion.soap.afluencia.endpoint;

import edu.uio.troletrace.afluencia.dto.LoteAfluencia;
import edu.uio.troletrace.afluencia.service.AfluenciaService;
import edu.uio.troletrace.carga.dto.CargaDto;
import edu.uio.troletrace.carga.dto.CargaErrorDto;
import edu.uio.troletrace.carga.service.CargaService;
import edu.uio.troletrace.integracion.soap.afluencia.exception.SoapFaultException;
import edu.uio.troletrace.integracion.soap.afluencia.request.RegistrarAfluenciaRequest;
import edu.uio.troletrace.integracion.soap.afluencia.response.ConsultarParadaResponse;
import edu.uio.troletrace.integracion.soap.afluencia.response.RegistrarAfluenciaResponse;
import edu.uio.troletrace.integracion.soap.afluencia.service.AfluenciaSoapService;
import edu.uio.troletrace.integracion.soap.afluencia.service.ContratoSoap;
import edu.uio.troletrace.integracion.soap.comun.SoapXml;
import edu.uio.troletrace.integracion.soap.sistema.CredencialesSoap;
import edu.uio.troletrace.shared.exception.BusinessException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import javax.xml.transform.dom.DOMSource;
import javax.xml.validation.Validator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.xml.sax.SAXException;

/**
 * Servidor SOAP 1.1 (document/literal) para el SISTEMA EXTERNO de contadores — contrato en resources/wsdl/afluencia-trolebus.wsdl.
 *
 *   GET  /ws/afluencia?wsdl  → WSDL (con la dirección del servidor actual)
 *   POST /ws/afluencia       → EnviarLote | ConsultarCarga | RegistrarAfluencia | ConsultarParada, o soap:Fault
 *
 * Flujo: parser endurecido (anti-XXE) → credencial de la cabecera (CredencialesSoap, BCrypt) → validación contra el
 * XSD del WSDL → el MISMO Service que usa REST (AfluenciaService, CargaService) → XML de respuesta.
 * Por qué SOAP aquí y REST adentro: el sistema externo impone un contrato formal (WSDL con tipos y errores tipados)
 * del que puede generar su cliente con wsimport; la app propia usa REST + JSON, más liviano.
 */
@RestController
@RequestMapping("/ws/afluencia")
public class AfluenciaSoapEndpoint {

    public static final String NS = ContratoSoap.NS;
    private static final MediaType XML = new MediaType("text", "xml", StandardCharsets.UTF_8);
    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    private static final Logger log = LoggerFactory.getLogger(AfluenciaSoapEndpoint.class);

    private final AfluenciaSoapService service;
    private final AfluenciaService afluencias;
    private final CargaService cargas;
    private final ContratoSoap contrato;
    private final CredencialesSoap credenciales;

    public AfluenciaSoapEndpoint(AfluenciaSoapService service, AfluenciaService afluencias, CargaService cargas, ContratoSoap contrato,
                                 CredencialesSoap credenciales) {
        this.service = service;
        this.afluencias = afluencias;
        this.cargas = cargas;
        this.contrato = contrato;
        this.credenciales = credenciales;
    }

    @GetMapping
    public ResponseEntity<String> wsdl(HttpServletRequest request) {
        return ResponseEntity.ok().contentType(XML)
                .body(contrato.wsdl().replace("http://localhost:8080/ws/afluencia", request.getRequestURL().toString()));
    }

    @PostMapping(consumes = {"text/xml", "application/soap+xml", "application/xml"})
    public ResponseEntity<String> invocar(@RequestBody String sobre) {
        Element op;
        Element credencial;
        try {
            Document doc = SoapXml.leer(sobre);
            op = SoapXml.contenidoBody(doc);
            credencial = SoapXml.cabecera(doc, NS, "Credencial");
        } catch (IOException | SAXException | IllegalArgumentException e) {
            return fault("soap:Client", "SOBRE_INVALIDO", "El sobre SOAP no se pudo leer: " + e.getMessage());
        }
        if (!NS.equals(op.getNamespaceURI())) return fault("soap:Client", "NAMESPACE_INVALIDO", "Se esperaba el namespace " + NS);
        try {
            CredencialesSoap.Sistema sistema = autenticar(credencial);
            try {
                contrato.validar(op);
            } catch (IOException | SAXException e) {
                String codigo = "EnviarLoteRequest".equals(op.getLocalName()) ? "LOTE_INVALIDO" : "PETICION_INVALIDA";
                return fault("soap:Client", codigo, "La petición no cumple el contrato WSDL: " + e.getMessage());
            }
            return switch (op.getLocalName()) {
                case "EnviarLoteRequest" -> ok(enviarLote(op, sistema));
                case "ConsultarCargaRequest" -> ok(consultarCarga(op, sistema));
                case "RegistrarAfluenciaRequest" -> ok(registrar(op));
                case "ConsultarParadaRequest" -> ok(consultar(op));
                default -> fault("soap:Client", "OPERACION_DESCONOCIDA", "Operación no soportada: " + op.getLocalName());
            };
        } catch (SoapFaultException e) {
            return fault(e.cliente() ? "soap:Client" : "soap:Server", e.codigo(), e.getMessage());
        } catch (BusinessException | ResourceNotFoundException e) {
            return fault("soap:Client", "REGLA_VIOLADA", e.getMessage());
        } catch (RuntimeException e) {
            log.error("Error en el endpoint SOAP", e);
            return fault("soap:Server", "ERROR_INTERNO", "Error interno del servidor");
        }
    }

    private CredencialesSoap.Sistema autenticar(Element credencial) {
        if (credencial == null)
            throw new SoapFaultException("CREDENCIAL_FALTANTE", "Falta la cabecera Credencial (sistema y clave) en el sobre", true);
        try {
            contrato.validar(credencial);
        } catch (IOException | SAXException e) {
            throw new SoapFaultException("CREDENCIAL_INVALIDA", "La cabecera Credencial está mal formada", true);
        }
        return credenciales.verificar(SoapXml.texto(credencial, "sistema"), SoapXml.texto(credencial, "clave"));
    }

    /**
     * Un lote de la carga masiva. El primero (sin idCarga) abre la carga; cada lote se guarda en su propia
     * transacción con JDBC batch; el último (ultimo=true) la cierra con su resumen y alertas.
     */
    private String enviarLote(Element op, CredencialesSoap.Sistema sistema) {
        String idTexto = SoapXml.texto(op, "idCarga");
        int numeroLote = Integer.parseInt(SoapXml.texto(op, "numeroLote"));
        boolean ultimo = Boolean.parseBoolean(SoapXml.texto(op, "ultimo"));
        Element registros = SoapXml.hijo(op, "registros");
        List<Element> filas = SoapXml.hijos(registros);

        long idCarga;
        if (idTexto == null) {
            String total = SoapXml.texto(op, "totalFilas");
            if (total == null) throw new SoapFaultException("LOTE_INVALIDO", "El primer lote (sin idCarga) debe indicar totalFilas", true);
            idCarga = cargas.abrirExterna(sistema.id(), SoapXml.texto(op, "archivo"), Integer.parseInt(total), filas.size()).id();
        } else {
            idCarga = Long.parseLong(idTexto);
            cargas.verificarAbierta(idCarga, sistema.id());
        }

        LoteAfluencia.Resultado r = afluencias.guardarLote(idCarga, leerFilas(filas), "SOAP");
        String estado = ultimo ? cargas.cerrar(idCarga).estado() : "EN_PROCESO";

        StringBuilder sb = new StringBuilder("<EnviarLoteResponse xmlns=\"" + NS + "\">")
                .append(el("idCarga", idCarga)).append(el("numeroLote", numeroLote)).append(el("recibidos", r.recibidas()))
                .append(el("insertados", r.insertadas())).append(el("duplicados", r.duplicadas())).append(el("rechazados", r.rechazadas()))
                .append(el("estadoCarga", estado));
        r.rechazos().forEach(x -> sb.append(fila("rechazo", x.linea(), x.codigo(), x.mensaje())));
        r.duplicados().forEach(x -> sb.append(fila("duplicado", x.linea(), x.codigo(), x.mensaje())));
        return sb.append("</EnviarLoteResponse>").toString();
    }

    /** Lee cada &lt;registro&gt; validándolo por separado contra el XSD: uno mal formado no tumba el lote. */
    private List<LoteAfluencia.Fila> leerFilas(List<Element> registros) {
        Validator v = contrato.validador();
        List<LoteAfluencia.Fila> out = new ArrayList<>(registros.size());
        int posicion = 0;
        for (Element r : registros) {
            posicion++;
            int linea = linea(r, posicion);
            String codigo = SoapXml.texto(r, "codigoParada");
            if (!"registro".equals(r.getLocalName())) {
                out.add(LoteAfluencia.Fila.mala(linea, codigo, "ELEMENTO_DESCONOCIDO", "Se esperaba <registro> y llegó <" + r.getLocalName() + ">"));
                continue;
            }
            try {
                v.validate(new DOMSource(r));
            } catch (SAXException | IOException e) {
                out.add(clasificar(linea, r, codigo, e.getMessage()));
                continue;
            }
            out.add(new LoteAfluencia.Fila(linea, codigo, instante(SoapXml.texto(r, "fechaHora")),
                    Integer.valueOf(SoapXml.texto(r, "personasEspera")), entero(SoapXml.texto(r, "ingresos")),
                    entero(SoapXml.texto(r, "salidas")), SoapXml.texto(r, "sentido"), null, null));
        }
        return out;
    }

    private String consultarCarga(Element op, CredencialesSoap.Sistema sistema) {
        long id = Long.parseLong(SoapXml.texto(op, "idCarga"));
        String max = SoapXml.texto(op, "maxErrores");
        CargaDto c = cargas.obtener(id);
        if (!sistema.codigo().equals(c.sistemaExterno()))
            throw new SoapFaultException("CARGA_AJENA", "La carga #" + id + " no fue enviada por " + sistema.codigo(), true);
        StringBuilder sb = new StringBuilder("<ConsultarCargaResponse xmlns=\"" + NS + "\">")
                .append(el("idCarga", c.id())).append(el("estado", c.estado())).append(el("sistema", c.sistemaExterno()))
                .append(el("archivo", c.archivo() == null ? "" : c.archivo())).append(el("totalFilas", c.solicitados()))
                .append(el("procesados", c.procesados())).append(el("insertados", c.guardados())).append(el("duplicados", c.duplicados()))
                .append(el("rechazados", c.rechazados())).append(el("lotes", c.lotes()));
        if (c.duracionMs() != null) sb.append(el("duracionMs", c.duracionMs()));
        if (c.mensaje() != null) sb.append(el("mensaje", c.mensaje()));
        int n = max == null ? 50 : Integer.parseInt(max);
        if (n > 0) for (CargaErrorDto e : cargas.errores(id, null, 0, n).contenido()) sb.append(fila("error", e.fila(), e.codigo(), e.mensaje()));
        return sb.append("</ConsultarCargaResponse>").toString();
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

    /** Traduce el error técnico del XSD a un código y una explicación en español, mirando qué campo está mal. */
    private static LoteAfluencia.Fila clasificar(int linea, Element r, String codigo, String detalle) {
        String personas = SoapXml.texto(r, "personasEspera");
        String fecha = SoapXml.texto(r, "fechaHora");
        String sentido = SoapXml.texto(r, "sentido");
        if (codigo == null || codigo.isBlank()) return LoteAfluencia.Fila.mala(linea, codigo, "CAMPO_VACIO", "Falta el código de la parada");
        if (codigo.length() > 12) return LoteAfluencia.Fila.mala(linea, codigo, "PARADA_DESCONOCIDA", "Código de parada demasiado largo: '" + codigo + "'");
        if (personas == null || personas.isBlank()) return LoteAfluencia.Fila.mala(linea, codigo, "CAMPO_VACIO", "Falta personasEspera");
        try {
            int n = Integer.parseInt(personas.trim());
            if (n < 0 || n > 5000) return LoteAfluencia.Fila.mala(linea, codigo, "PERSONAS_FUERA_DE_RANGO", "personasEspera = " + n + " (debe estar entre 0 y 5000)");
        } catch (NumberFormatException e) {
            return LoteAfluencia.Fila.mala(linea, codigo, "FORMATO_NUMERO", "personasEspera no es un número entero: '" + personas + "'");
        }
        if (fecha == null || fecha.isBlank()) return LoteAfluencia.Fila.mala(linea, codigo, "CAMPO_VACIO", "Falta fechaHora");
        try {
            instante(fecha);
        } catch (DateTimeParseException e) {
            return LoteAfluencia.Fila.mala(linea, codigo, "FORMATO_FECHA", "fechaHora no es una fecha válida: '" + fecha + "'");
        }
        if (sentido != null && !sentido.equals("SN") && !sentido.equals("NS"))
            return LoteAfluencia.Fila.mala(linea, codigo, "SENTIDO_INVALIDO", "sentido = '" + sentido + "' (debe ser SN o NS)");
        for (String campo : new String[]{"ingresos", "salidas"}) {
            String t = SoapXml.texto(r, campo);
            if (t != null && !t.matches("\\d+")) return LoteAfluencia.Fila.mala(linea, codigo, "FORMATO_NUMERO", campo + " no es un número entero positivo: '" + t + "'");
        }
        return LoteAfluencia.Fila.mala(linea, codigo, "XML_INVALIDO", "El registro no cumple el contrato WSDL: " + detalle);
    }

    private static int linea(Element r, int posicion) {
        try {
            return Integer.parseInt(r.getAttribute("linea").trim());
        } catch (NumberFormatException e) {
            return posicion;
        }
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

    private static String fila(String nombre, int linea, String codigo, String mensaje) {
        return "<" + nombre + ">" + el("linea", linea) + el("codigo", codigo) + el("mensaje", mensaje) + "</" + nombre + ">";
    }

    private static ResponseEntity<String> ok(String cuerpo) {
        return ResponseEntity.ok().contentType(XML).body(sobre(cuerpo));
    }

    private static String sobre(String cuerpo) {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?><soap:Envelope xmlns:soap=\"" + SoapXml.SOAP11 + "\"><soap:Body>"
                + cuerpo + "</soap:Body></soap:Envelope>";
    }

    /** SOAP 1.1: los Fault se responden con HTTP 500 y el detalle tipado del WSDL (ErrorTrolebus). */
    private static ResponseEntity<String> fault(String faultcode, String codigo, String mensaje) {
        String m = SoapXml.escapar(mensaje);
        String cuerpo = "<soap:Fault><faultcode>" + faultcode + "</faultcode><faultstring xml:lang=\"es\">" + m + "</faultstring>"
                + "<detail><ErrorTrolebus xmlns=\"" + NS + "\"><codigo>" + codigo + "</codigo><mensaje>" + m + "</mensaje></ErrorTrolebus></detail></soap:Fault>";
        return ResponseEntity.internalServerError().contentType(XML).body(sobre(cuerpo));
    }
}
