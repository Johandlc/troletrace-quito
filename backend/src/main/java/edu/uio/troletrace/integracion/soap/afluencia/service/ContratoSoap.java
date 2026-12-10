package edu.uio.troletrace.integracion.soap.afluencia.service;

import edu.uio.troletrace.integracion.soap.comun.SoapXml;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import javax.xml.transform.dom.DOMSource;
import javax.xml.validation.Schema;
import javax.xml.validation.Validator;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.w3c.dom.Element;
import org.xml.sax.SAXException;

/** El contrato WSDL cargado una sola vez: texto (para servirlo) y esquema XSD (para validar sobres y registros). */
@Component
public class ContratoSoap {

    public static final String NS = "urn:troletrace:afluencia:v1";
    private static final String WSDL = "wsdl/afluencia-trolebus.wsdl";

    private final String wsdl;
    private final Schema esquema;

    public ContratoSoap() throws IOException, SAXException {
        try (InputStream in = new ClassPathResource(WSDL).getInputStream()) {
            this.wsdl = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
        try (InputStream in = new ClassPathResource(WSDL).getInputStream()) {
            this.esquema = SoapXml.esquemaDesdeWsdl(in);
        }
    }

    public String wsdl() {
        return wsdl;
    }

    /** Valida un elemento (operación o registro) contra el XSD del WSDL. */
    public void validar(Element elemento) throws IOException, SAXException {
        esquema.newValidator().validate(new DOMSource(elemento));
    }

    /** Un validador reutilizable (no es thread-safe: uno por hilo/lote). */
    public Validator validador() {
        return esquema.newValidator();
    }
}
