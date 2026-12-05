package edu.uio.troletrace.eventos;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** GET /api/v1/eventos → flujo text/event-stream con un evento "datos" cada vez que llega afluencia nueva. */
@Tag(name = "Eventos en vivo")
@RestController
@RequestMapping("/api/v1/eventos")
public class EventosController {

    private final EventosService eventos;

    public EventosController(EventosService eventos) {
        this.eventos = eventos;
    }

    @Operation(summary = "Suscripción a datos en vivo (Server-Sent Events)")
    @GetMapping(produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter suscribir() {
        return eventos.suscribir();
    }
}
