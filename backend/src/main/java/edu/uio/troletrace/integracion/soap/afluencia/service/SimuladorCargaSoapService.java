package edu.uio.troletrace.integracion.soap.afluencia.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.carga.dto.CargaDto;
import edu.uio.troletrace.carga.repository.CargaDatosRepository;
import edu.uio.troletrace.carga.service.CargaService;
import edu.uio.troletrace.clima.repository.LecturaClimaRepository;
import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import edu.uio.troletrace.integracion.soap.comun.SoapXml;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.exception.BusinessException;
import edu.uio.troletrace.shared.util.Aleatorio;
import edu.uio.troletrace.simulacion.rules.ModeloDemanda;
import jakarta.annotation.PreDestroy;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.w3c.dom.Element;

/**
 * Simulación de cargas SOAP: genera 2 000, 5 000, 10 000 o 100 000 lecturas como si las enviaran los contadores
 * de las paradas, las arma en SOBRES SOAP reales (RegistrarAfluenciaLote, 1 000 registros por sobre) y las pasa
 * por el mismo camino que el endpoint /ws/afluencia: lectura del XML con parser seguro, validación contra el
 * WSDL, reglas de negocio e inserción en PostgreSQL. Todo queda en carga_datos (conteos y estado) y en
 * carga_error (cada registro rechazado con su motivo).
 *
 * Un porcentaje de registros sale mal a propósito (parada inexistente, personas fuera de rango, fecha futura
 * o mal escrita, sentido inválido, duplicados) para que la pantalla muestre qué se guardó y qué no.
 * Corre en segundo plano, de a una carga por vez; la pantalla consulta el avance con GET /api/v1/cargas/{id}.
 */
@Service
public class SimuladorCargaSoapService {

    public static final List<Integer> CANTIDADES = List.of(2000, 5000, 10000, 100000);
    static final int POR_SOBRE = 1000;
    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");
    private static final DateTimeFormatter ISO = DateTimeFormatter.ISO_LOCAL_DATE_TIME;
    private static final Logger log = LoggerFactory.getLogger(SimuladorCargaSoapService.class);

    private final CargaDatosRepository cargas;
    private final CargaService cargaService;
    private final ParadaRepository paradas;
    private final LecturaClimaRepository clima;
    private final ContratoSoap contrato;
    private final ProcesadorLoteSoap procesador;
    private final ActividadService actividad;
    private final ApplicationEventPublisher eventos;
    private final TransactionTemplate tx;
    private final JdbcTemplate jdbc;
    private final ExecutorService hilo = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "carga-soap");
        t.setDaemon(true);
        return t;
    });

    public SimuladorCargaSoapService(CargaDatosRepository cargas, CargaService cargaService, ParadaRepository paradas,
                                     LecturaClimaRepository clima, ContratoSoap contrato, ProcesadorLoteSoap procesador,
                                     ActividadService actividad, ApplicationEventPublisher eventos, PlatformTransactionManager tm,
                                     JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.cargas = cargas;
        this.cargaService = cargaService;
        this.paradas = paradas;
        this.clima = clima;
        this.contrato = contrato;
        this.procesador = procesador;
        this.actividad = actividad;
        this.eventos = eventos;
        this.tx = new TransactionTemplate(tm);
    }

    /** Crea la carga y la procesa en segundo plano. Devuelve la carga EN_PROCESO para seguir su avance. */
    public CargaDto iniciar(int cantidad, int porcentajeErrores, Long usuarioId) {
        long id = crear(cantidad, porcentajeErrores, usuarioId);
        hilo.submit(() -> ejecutar(id));
        return cargaService.obtener(id);
    }

    /** Igual que iniciar pero esperando el resultado (pruebas y uso por consola). */
    public CargaDto ejecutarAhora(int cantidad, int porcentajeErrores, Long usuarioId) {
        long id = crear(cantidad, porcentajeErrores, usuarioId);
        ejecutar(id);
        return cargaService.obtener(id);
    }

    private long crear(int cantidad, int porcentajeErrores, Long usuarioId) {
        if (!CANTIDADES.contains(cantidad)) throw new BusinessException("La cantidad debe ser 2000, 5000, 10000 o 100000");
        if (porcentajeErrores < 0 || porcentajeErrores > 30) throw new BusinessException("El porcentaje de errores va de 0 a 30");
        cargas.findFirstByEstado("EN_PROCESO").ifPresent(c -> {
            throw new BusinessException("Ya hay una carga en proceso (#" + c.getId() + "); espera a que termine");
        });
        // Se escribe con SQL directo (no con la entidad) para que los contadores que suma el procesador por JDBC
        // nunca queden tapados por una copia vieja de la entidad en memoria.
        return tx.execute(s -> jdbc.queryForObject("""
                INSERT INTO carga_datos (tipo, solicitados, porcentaje_errores, estado, usuario_id, iniciado_en, creado_en, actualizado_en)
                VALUES ('SOAP_SIMULADO', ?, ?, 'EN_PROCESO', ?, now(), now(), now()) RETURNING id""", Long.class,
                cantidad, porcentajeErrores, usuarioId));
    }

    void ejecutar(long cargaId) {
        long t0 = System.currentTimeMillis();
        try {
            int[] pedido = jdbc.queryForObject("SELECT solicitados, porcentaje_errores FROM carga_datos WHERE id = ?",
                    (rs, i) -> new int[]{rs.getInt(1), rs.getInt(2)}, cargaId);
            int solicitados = pedido[0];
            List<Parada> activas = paradas.findByActivaTrueOrderByOrdenAsc();
            if (activas.isEmpty()) throw new IllegalStateException("No hay paradas activas en la base");
            Long climaId = clima.findFirstByOrderByRegistradoEnDesc().map(l -> l.getId()).orElse(null);
            Generador gen = new Generador(activas, pedido[1], cargaId * 7919L + solicitados);
            Set<String> vistos = new HashSet<>();
            for (int desde = 1; desde <= solicitados; desde += POR_SOBRE) {
                int hasta = Math.min(solicitados, desde + POR_SOBRE - 1);
                String xml = gen.sobre(cargaId, desde, hasta);
                // mismo camino que una petición HTTP a /ws/afluencia: XML seguro → validar sobre → procesar registros
                Element op = SoapXml.contenidoBody(SoapXml.leer(xml));
                contrato.validar(op);
                final int base = desde;
                tx.executeWithoutResult(s -> procesador.procesar(op, cargaId, base, climaId, vistos));
            }
            int alertas = tx.execute(s -> procesador.abrirAlertas(cargaId));
            terminar(cargaId, null, t0, alertas);
        } catch (Exception e) {
            log.error("La carga SOAP #{} falló", cargaId, e);
            terminar(cargaId, e, t0, 0);
        }
    }

    private void terminar(long cargaId, Exception error, long t0, int alertas) {
        int[] n = jdbc.queryForObject("SELECT solicitados, guardados, rechazados FROM carga_datos WHERE id = ?",
                (rs, i) -> new int[]{rs.getInt(1), rs.getInt(2), rs.getInt(3)}, cargaId);
        String estado;
        String texto;
        if (error != null) {
            estado = "FALLIDA";
            String m = error.getMessage() == null ? error.getClass().getSimpleName() : error.getMessage();
            texto = "La carga se detuvo: " + m + ". Se guardaron " + n[1] + " de " + n[0] + " registros.";
        } else {
            estado = n[2] > 0 ? "CON_ERRORES" : "COMPLETADA";
            texto = n[1] + " registros guardados y " + n[2] + " rechazados" + (alertas > 0 ? "; " + alertas + " alertas de parada saturada" : "");
        }
        String mensaje = texto.length() > 500 ? texto.substring(0, 500) : texto;
        tx.executeWithoutResult(s -> {
            jdbc.update("UPDATE carga_datos SET estado = ?, mensaje = ?, duracion_ms = ?, terminado_en = now(), actualizado_en = now() WHERE id = ?",
                    estado, mensaje, System.currentTimeMillis() - t0, cargaId);
            actividad.registrar("Carga SOAP #" + cargaId + ": " + mensaje, error == null ? "ext" : "danger", "sistema");
        });
        eventos.publishEvent(new DatosActualizadosEvent("carga", null, n[1], "SOAP"));
    }

    /** Si el servidor se reinició a mitad de una carga, se marca como fallida para no bloquear las siguientes. */
    @EventListener(ApplicationReadyEvent.class)
    public void cerrarInterrumpidas() {
        tx.executeWithoutResult(s -> jdbc.update("""
                UPDATE carga_datos SET estado = 'FALLIDA', terminado_en = now(), actualizado_en = now(),
                       mensaje = 'Interrumpida: el servidor se reinició durante la carga. Se guardaron ' || guardados || ' de ' || solicitados || '.'
                WHERE estado = 'EN_PROCESO'"""));
    }

    @PreDestroy
    void apagar() {
        hilo.shutdownNow();
    }

    /** Genera lecturas plausibles (modelo de demanda del Trolebús) y mete errores a propósito. */
    static final class Generador {
        private final List<Parada> paradas;
        private final double tasaError;
        private final Aleatorio r;
        private final Set<String> usados = new HashSet<>();
        private final LocalDate hoy = LocalDate.now(QUITO);
        private String ultimoValido;

        Generador(List<Parada> paradas, int porcentajeErrores, long semilla) {
            this.paradas = paradas;
            this.tasaError = porcentajeErrores / 100.0;
            this.r = new Aleatorio(semilla);
        }

        String sobre(long cargaId, int desde, int hasta) {
            StringBuilder sb = new StringBuilder(220 * (hasta - desde + 1) + 300);
            sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?><soap:Envelope xmlns:soap=\"").append(SoapXml.SOAP11)
                    .append("\" xmlns:t=\"").append(ContratoSoap.NS).append("\"><soap:Body>")
                    .append("<t:RegistrarAfluenciaLoteRequest referencia=\"carga-").append(cargaId).append('-').append(desde).append("\">");
            for (int i = desde; i <= hasta; i++) sb.append(r.siguiente() < tasaError ? malo() : bueno());
            return sb.append("</t:RegistrarAfluenciaLoteRequest></soap:Body></soap:Envelope>").toString();
        }

        private String bueno() {
            Parada p = paradas.get((int) (r.siguiente() * paradas.size()));
            int minuto = ModeloDemanda.INICIO_SERVICIO + (int) (r.siguiente() * (ModeloDemanda.FIN_SERVICIO - ModeloDemanda.INICIO_SERVICIO));
            LocalDateTime t = hoy.minusDays(1 + (int) (r.siguiente() * 7)).atStartOfDay().plusMinutes(minuto).plusSeconds((int) (r.siguiente() * 60));
            while (!usados.add(p.getCodigo() + t)) t = t.plusSeconds(1); // nunca un duplicado accidental
            int personas = Math.min(5000, ModeloDemanda.personas(p.getCapacidad(), p.getSector(), p.getTipo(), minuto, 1.0, r.normal()));
            String sentido = ModeloDemanda.sentido(p.getSector(), minuto, r.siguiente());
            ultimoValido = registro(p.getCodigo(), t.format(ISO), String.valueOf(personas), (int) (r.siguiente() * 40), (int) (r.siguiente() * 40), sentido);
            return ultimoValido;
        }

        private String malo() {
            Parada p = paradas.get((int) (r.siguiente() * paradas.size()));
            String fecha = hoy.minusDays(1).atTime(8, 0).plusSeconds((long) (r.siguiente() * 36000)).format(ISO);
            return switch ((int) (r.siguiente() * 7)) {
                case 0 -> registro("TR-" + (90 + (int) (r.siguiente() * 9)), fecha, "80", 5, 3, "SN");          // parada que no existe
                case 1 -> registro(p.getCodigo(), fecha, String.valueOf(-1 - (int) (r.siguiente() * 50)), 0, 0, "SN"); // personas negativas
                case 2 -> registro(p.getCodigo(), fecha, String.valueOf(6000 + (int) (r.siguiente() * 4000)), 0, 0, "NS"); // demasiadas personas
                case 3 -> registro(p.getCodigo(), LocalDateTime.now(QUITO).plusDays(2 + (int) (r.siguiente() * 5)).withNano(0).format(ISO), "60", 2, 1, "SN"); // fecha futura
                case 4 -> registro(p.getCodigo(), hoy.minusDays(1) + "T25:61:00", "70", 1, 1, "SN");             // hora imposible
                case 5 -> registro(p.getCodigo(), fecha, "55", 1, 1, "EO");                                        // sentido que no existe
                default -> ultimoValido != null ? ultimoValido : registro("", fecha, "40", 0, 0, "SN");             // duplicado (o parada vacía)
            };
        }

        private static String registro(String codigo, String fecha, String personas, int ingresos, int salidas, String sentido) {
            return "<t:registro><t:codigoParada>" + SoapXml.escapar(codigo) + "</t:codigoParada><t:fechaHora>" + fecha
                    + "</t:fechaHora><t:personasEspera>" + personas + "</t:personasEspera><t:ingresos>" + ingresos
                    + "</t:ingresos><t:salidas>" + salidas + "</t:salidas><t:sentido>" + sentido + "</t:sentido></t:registro>";
        }
    }
}
