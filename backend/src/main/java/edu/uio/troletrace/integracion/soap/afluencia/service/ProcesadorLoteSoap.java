package edu.uio.troletrace.integracion.soap.afluencia.service;

import edu.uio.troletrace.integracion.soap.comun.SoapXml;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javax.xml.transform.dom.DOMSource;
import javax.xml.validation.Validator;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

/**
 * Procesa el contenido de un sobre RegistrarAfluenciaLote (hasta 1 000 registros):
 *   1. cada <registro> se valida contra el elemento global "registro" del WSDL (tipos y rangos);
 *   2. reglas de negocio: la parada existe y está activa, la fecha no es futura, no hay duplicados;
 *   3. los válidos se insertan en afluencia con INSERT por lotes (fuente SOAP, carga_id, lectura_clima_id);
 *      los rechazados van a carga_error con su fila y motivo, y se suman los contadores de carga_datos.
 * Lo usan el endpoint /ws/afluencia (lotes de terceros) y el simulador de cargas SOAP: es el mismo camino.
 * Debe llamarse dentro de una transacción.
 */
@Component
public class ProcesadorLoteSoap {

    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");

    public record Rechazo(int fila, String codigoParada, Long paradaId, String codigo, String mensaje) {
    }

    public record Resultado(int recibidos, int guardados, int rechazados, List<Rechazo> rechazos) {
    }

    private record Fila(long paradaId, Instant fecha, int personas, int ingresos, int salidas, String sentido) {
    }

    private final ContratoSoap contrato;
    private final ParadaRepository paradas;
    private final JdbcTemplate jdbc;

    public ProcesadorLoteSoap(ContratoSoap contrato, ParadaRepository paradas, JdbcTemplate jdbc) {
        this.contrato = contrato;
        this.paradas = paradas;
        this.jdbc = jdbc;
    }

    /**
     * @param operacion elemento RegistrarAfluenciaLoteRequest ya validado como sobre
     * @param cargaId   carga_datos a la que pertenecen los registros
     * @param filaBase  número de la primera fila de este sobre dentro de la carga (1, 1001, 2001…)
     * @param climaId   lectura de clima a enlazar (o null)
     * @param vistos    claves parada|segundo ya guardadas en esta carga, para detectar duplicados entre sobres
     */
    public Resultado procesar(Element operacion, long cargaId, int filaBase, Long climaId, Set<String> vistos) {
        Map<String, Parada> porCodigo = new HashMap<>();
        paradas.findAll().forEach(p -> porCodigo.put(p.getCodigo().toUpperCase(), p));
        Validator validador = contrato.validador();
        Instant limiteFuturo = Instant.now().plusSeconds(300);

        List<Fila> validas = new ArrayList<>();
        List<Rechazo> rechazos = new ArrayList<>();
        NodeList hijos = operacion.getChildNodes();
        int fila = filaBase - 1;
        for (int i = 0; i < hijos.getLength(); i++) {
            if (hijos.item(i).getNodeType() != Node.ELEMENT_NODE) continue;
            Element r = (Element) hijos.item(i);
            fila++;
            String codigo = SoapXml.texto(r, "codigoParada");
            Parada p = codigo == null ? null : porCodigo.get(codigo.trim().toUpperCase());
            Long paradaId = p == null ? null : p.getId();
            if (!"registro".equals(r.getLocalName()) || !ContratoSoap.NS.equals(r.getNamespaceURI())) {
                rechazos.add(new Rechazo(fila, codigo, paradaId, "ELEMENTO_DESCONOCIDO", "Se esperaba <registro> y llegó <" + r.getLocalName() + ">"));
                continue;
            }
            try {
                validador.validate(new DOMSource(r));
            } catch (Exception e) {
                rechazos.add(clasificar(fila, r, codigo, paradaId, e.getMessage()));
                continue;
            }
            if (p == null) {
                rechazos.add(new Rechazo(fila, codigo, null, "PARADA_DESCONOCIDA", "No existe la parada con código '" + codigo + "'"));
                continue;
            }
            if (!Boolean.TRUE.equals(p.getActiva())) {
                rechazos.add(new Rechazo(fila, codigo, paradaId, "PARADA_INACTIVA", "La parada " + p.getNombre() + " está fuera de servicio"));
                continue;
            }
            Instant fecha = instante(SoapXml.texto(r, "fechaHora"));
            if (fecha.isAfter(limiteFuturo)) {
                rechazos.add(new Rechazo(fila, codigo, paradaId, "FECHA_FUTURA", "La fecha " + SoapXml.texto(r, "fechaHora") + " está en el futuro"));
                continue;
            }
            if (!vistos.add(p.getId() + "|" + fecha.getEpochSecond())) {
                rechazos.add(new Rechazo(fila, codigo, paradaId, "DUPLICADO", "Ya llegó una lectura de " + p.getNombre() + " con la misma fecha y hora"));
                continue;
            }
            String sentido = SoapXml.texto(r, "sentido");
            validas.add(new Fila(p.getId(), fecha, Integer.parseInt(SoapXml.texto(r, "personasEspera")),
                    entero(SoapXml.texto(r, "ingresos")), entero(SoapXml.texto(r, "salidas")), sentido == null ? "SN" : sentido));
        }

        if (!validas.isEmpty()) {
            jdbc.batchUpdate("""
                    INSERT INTO afluencia (parada_id, registrado_en, personas_espera, ingresos, salidas, sentido, fuente,
                                           carga_id, lectura_clima_id, creado_en, actualizado_en)
                    VALUES (?, ?, ?, ?, ?, ?, 'SOAP', ?, ?, now(), now())""", validas, 1000, (ps, f) -> {
                ps.setLong(1, f.paradaId());
                ps.setTimestamp(2, Timestamp.from(f.fecha()));
                ps.setInt(3, f.personas());
                ps.setInt(4, f.ingresos());
                ps.setInt(5, f.salidas());
                ps.setString(6, f.sentido());
                ps.setLong(7, cargaId);
                ps.setObject(8, climaId);
            });
        }
        if (!rechazos.isEmpty()) {
            jdbc.batchUpdate("INSERT INTO carga_error (carga_id, fila, codigo_parada, parada_id, codigo, mensaje) VALUES (?, ?, ?, ?, ?, ?)",
                    rechazos, 1000, (ps, x) -> {
                        ps.setLong(1, cargaId);
                        ps.setInt(2, x.fila());
                        ps.setString(3, recortar(x.codigoParada(), 20));
                        ps.setObject(4, x.paradaId());
                        ps.setString(5, x.codigo());
                        ps.setString(6, recortar(x.mensaje(), 300));
                    });
        }
        int recibidos = validas.size() + rechazos.size();
        jdbc.update("UPDATE carga_datos SET procesados = procesados + ?, guardados = guardados + ?, rechazados = rechazados + ?, actualizado_en = now() WHERE id = ?",
                recibidos, validas.size(), rechazos.size(), cargaId);
        return new Resultado(recibidos, validas.size(), rechazos.size(), rechazos);
    }

    /**
     * Al terminar una carga: una alerta CRITICA por parada que haya superado su capacidad, enlazada a la
     * lectura más alta (alerta.afluencia_id) y a la carga (alerta.carga_id). Devuelve cuántas se abrieron.
     */
    public int abrirAlertas(long cargaId) {
        return jdbc.update("""
                INSERT INTO alerta (parada_id, nivel, mensaje, ocupacion_pct, atendida, afluencia_id, carga_id, creado_en, actualizado_en)
                SELECT DISTINCT ON (a.parada_id) a.parada_id, 'CRITICA',
                       '[SOAP carga #' || a.carga_id || '] ' || p.nombre || ': ' || a.personas_espera || ' personas esperando ('
                         || round(a.personas_espera * 100.0 / p.capacidad) || ' % de capacidad)',
                       round(a.personas_espera * 100.0 / p.capacidad), FALSE, a.id, a.carga_id, now(), now()
                FROM afluencia a JOIN parada p ON p.id = a.parada_id
                WHERE a.carga_id = ? AND a.personas_espera * 100.0 / p.capacidad >= 100
                ORDER BY a.parada_id, a.personas_espera DESC""", cargaId);
    }

    /** Traduce el error técnico del XSD a un código y una explicación en español, mirando qué campo está mal. */
    private static Rechazo clasificar(int fila, Element r, String codigo, Long paradaId, String detalle) {
        String personas = SoapXml.texto(r, "personasEspera");
        String fecha = SoapXml.texto(r, "fechaHora");
        String sentido = SoapXml.texto(r, "sentido");
        if (codigo == null || codigo.isBlank()) return new Rechazo(fila, codigo, null, "PARADA_VACIA", "Falta el código de la parada");
        if (codigo.length() > 12) return new Rechazo(fila, codigo, null, "PARADA_DESCONOCIDA", "Código de parada demasiado largo: '" + codigo + "'");
        try {
            int n = Integer.parseInt(personas == null ? "" : personas.trim());
            if (n < 0 || n > 5000) return new Rechazo(fila, codigo, paradaId, "PERSONAS_FUERA_DE_RANGO", "personasEspera = " + n + " (debe estar entre 0 y 5000)");
        } catch (NumberFormatException e) {
            return new Rechazo(fila, codigo, paradaId, "PERSONAS_INVALIDAS", "personasEspera no es un número entero: '" + personas + "'");
        }
        if (fecha == null) return new Rechazo(fila, codigo, paradaId, "FECHA_INVALIDA", "Falta fechaHora");
        try {
            instante(fecha);
        } catch (DateTimeParseException e) {
            return new Rechazo(fila, codigo, paradaId, "FECHA_INVALIDA", "fechaHora no es una fecha válida: '" + fecha + "'");
        }
        if (sentido != null && !sentido.equals("SN") && !sentido.equals("NS"))
            return new Rechazo(fila, codigo, paradaId, "SENTIDO_INVALIDO", "sentido = '" + sentido + "' (debe ser SN o NS)");
        return new Rechazo(fila, codigo, paradaId, "XML_INVALIDO", "El registro no cumple el contrato WSDL: " + detalle);
    }

    /** xs:dateTime admite fechas con o sin zona horaria; sin zona se asume hora de Quito. */
    static Instant instante(String texto) {
        try {
            return OffsetDateTime.parse(texto).toInstant();
        } catch (DateTimeParseException e) {
            return LocalDateTime.parse(texto).atZone(QUITO).toInstant();
        }
    }

    private static int entero(String s) {
        return s == null ? 0 : Integer.parseInt(s.trim());
    }

    private static String recortar(String s, int max) {
        return s == null ? null : s.length() > max ? s.substring(0, max) : s;
    }
}
