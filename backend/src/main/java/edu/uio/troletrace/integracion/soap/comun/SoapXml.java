package edu.uio.troletrace.integracion.soap.comun;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import javax.xml.transform.dom.DOMSource;
import javax.xml.validation.Schema;
import javax.xml.validation.SchemaFactory;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.SAXException;

/**
 * Utilidades XML para SOAP sin dependencias externas (JAXP del JDK).
 *
 * Seguridad: el parser rechaza DOCTYPE y entidades externas, lo que bloquea ataques XXE y
 * "billion laughs" si el tercero (o alguien en el medio) devolviera XML malicioso.
 */
public final class SoapXml {

    public static final String SOAP11 = "http://schemas.xmlsoap.org/soap/envelope/";
    private static final String XSD = XMLConstants.W3C_XML_SCHEMA_NS_URI;

    private SoapXml() {
    }

    /** DocumentBuilder con espacios de nombres y endurecido contra XXE. */
    public static DocumentBuilder builderSeguro() {
        try {
            DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
            f.setNamespaceAware(true);
            f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            f.setFeature("http://xml.org/sax/features/external-general-entities", false);
            f.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            f.setXIncludeAware(false);
            f.setExpandEntityReferences(false);
            return f.newDocumentBuilder();
        } catch (ParserConfigurationException e) {
            throw new IllegalStateException("No se pudo configurar el parser XML", e);
        }
    }

    public static Document leer(String xml) throws IOException, SAXException {
        return builderSeguro().parse(new ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8)));
    }

    /**
     * Compila el &lt;xs:schema&gt; embebido en un WSDL para validar los mensajes contra el contrato.
     */
    public static Schema esquemaDesdeWsdl(InputStream wsdl) throws IOException, SAXException {
        Document doc = builderSeguro().parse(wsdl);
        NodeList esquemas = doc.getElementsByTagNameNS(XSD, "schema");
        if (esquemas.getLength() == 0) throw new IllegalStateException("El WSDL no contiene un xs:schema");
        SchemaFactory sf = SchemaFactory.newInstance(XSD);
        sf.setProperty(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        sf.setProperty(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        return sf.newSchema(new DOMSource(esquemas.item(0)));
    }

    /** Primer elemento hijo de Body (la operación o el Fault). */
    public static Element contenidoBody(Document envelope) {
        NodeList bodies = envelope.getElementsByTagNameNS(SOAP11, "Body");
        if (bodies.getLength() == 0) throw new IllegalArgumentException("Respuesta sin soap:Body");
        for (Node n = bodies.item(0).getFirstChild(); n != null; n = n.getNextSibling()) {
            if (n instanceof Element e) return e;
        }
        throw new IllegalArgumentException("soap:Body vacío");
    }

    /** Elemento de soap:Header con ese namespace y nombre (null si no hay cabecera o no está). */
    public static Element cabecera(Document envelope, String ns, String nombreLocal) {
        NodeList headers = envelope.getElementsByTagNameNS(SOAP11, "Header");
        if (headers.getLength() == 0) return null;
        for (Node n = headers.item(0).getFirstChild(); n != null; n = n.getNextSibling()) {
            if (n instanceof Element e && ns.equals(e.getNamespaceURI()) && nombreLocal.equals(e.getLocalName())) return e;
        }
        return null;
    }

    /** Primer hijo con ese nombre local (null si no existe). */
    public static Element hijo(Element padre, String nombreLocal) {
        for (Node n = padre.getFirstChild(); n != null; n = n.getNextSibling()) {
            if (n instanceof Element e && nombreLocal.equals(e.getLocalName())) return e;
        }
        return null;
    }

    /** Hijos elemento (ignora texto y comentarios). */
    public static java.util.List<Element> hijos(Element padre) {
        java.util.List<Element> l = new java.util.ArrayList<>();
        if (padre == null) return l;
        for (Node n = padre.getFirstChild(); n != null; n = n.getNextSibling()) if (n instanceof Element e) l.add(e);
        return l;
    }

    /** Texto del primer hijo con ese nombre local (null si no existe). */
    public static String texto(Element padre, String nombreLocal) {
        for (Node n = padre.getFirstChild(); n != null; n = n.getNextSibling()) {
            if (n instanceof Element e && nombreLocal.equals(e.getLocalName())) return e.getTextContent().trim();
        }
        return null;
    }

    /** Busca en todo el subárbol el texto del primer elemento con ese nombre local. */
    public static String textoProfundo(Element raiz, String nombreLocal) {
        NodeList l = raiz.getElementsByTagNameNS("*", nombreLocal);
        return l.getLength() == 0 ? null : l.item(0).getTextContent().trim();
    }

    /** Escapa texto para incluirlo dentro de un elemento XML. */
    public static String escapar(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&apos;");
    }
}
