package edu.uio.troletrace.eventos;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Datos en vivo por Server-Sent Events: en vez de que cada navegador pregunte cada 30 s, el backend
 * avisa al instante cuando se guarda afluencia nueva. Cada pestaña abierta es un SseEmitter.
 */
@Service
public class EventosService {

    private static final Logger log = LoggerFactory.getLogger(EventosService.class);
    private static final long DURACION_MS = 30L * 60 * 1000; // el navegador se reconecta solo

    private final List<SseEmitter> conexiones = new CopyOnWriteArrayList<>();

    public SseEmitter suscribir() {
        SseEmitter e = new SseEmitter(DURACION_MS);
        conexiones.add(e);
        e.onCompletion(() -> conexiones.remove(e));
        e.onTimeout(() -> conexiones.remove(e));
        e.onError(x -> conexiones.remove(e));
        enviar(e, "hola", Map.of("conectados", conexiones.size(), "en", Instant.now().toEpochMilli()));
        return e;
    }

    public int conectados() {
        return conexiones.size();
    }

    /** Se ejecuta cuando la transacción que guardó los datos ya hizo commit (o de inmediato si no había transacción). */
    @TransactionalEventListener(fallbackExecution = true)
    public void alGuardar(DatosActualizadosEvent ev) {
        var datos = new java.util.HashMap<String, Object>();
        datos.put("tipo", ev.tipo());
        datos.put("paradaId", ev.paradaId());
        datos.put("registros", ev.registros());
        datos.put("fuente", ev.fuente());
        datos.put("en", Instant.now().toEpochMilli());
        conexiones.forEach(c -> enviar(c, "datos", datos));
        log.debug("SSE: {} registros ({}) enviados a {} conexiones", ev.registros(), ev.fuente(), conexiones.size());
    }

    /** Latido cada 25 s para que proxies y navegadores no cierren la conexión por inactividad. */
    @Scheduled(fixedRate = 25_000)
    public void latido() {
        conexiones.forEach(c -> {
            try {
                c.send(SseEmitter.event().comment("latido"));
            } catch (IOException | IllegalStateException x) {
                conexiones.remove(c);
            }
        });
    }

    private void enviar(SseEmitter e, String nombre, Object datos) {
        try {
            e.send(SseEmitter.event().name(nombre).data(datos));
        } catch (IOException | IllegalStateException x) {
            conexiones.remove(e);
        }
    }
}
