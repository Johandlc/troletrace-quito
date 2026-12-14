package edu.uio.troletrace.shared.response;

import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/** Respuestas REST comunes: 201 Created con la cabecera Location del recurso nuevo y 204 No Content. */
public final class Respuestas {

    private Respuestas() {
    }

    /** 201 + Location = URL actual + "/{id}" (POST /api/v1/paradas → Location: /api/v1/paradas/36). */
    public static <T> ResponseEntity<ApiResponse<T>> creado(String mensaje, T dato, Object id) {
        URI uri = ServletUriComponentsBuilder.fromCurrentRequestUri().path("/{id}").buildAndExpand(id).toUri();
        return ResponseEntity.created(uri).body(ApiResponse.ok(mensaje, dato));
    }

    /** 201 + Location en otra colección (p. ej. POST /simulaciones/ejecutar → /simulaciones/{id}). */
    public static <T> ResponseEntity<ApiResponse<T>> creadoEn(String coleccion, String mensaje, T dato, Object id) {
        URI uri = ServletUriComponentsBuilder.fromCurrentContextPath().path(coleccion + "/{id}").buildAndExpand(id).toUri();
        return ResponseEntity.created(uri).body(ApiResponse.ok(mensaje, dato));
    }

    /** 204 sin cuerpo: se usa al eliminar. */
    public static ResponseEntity<Void> sinContenido() {
        return ResponseEntity.noContent().build();
    }
}
