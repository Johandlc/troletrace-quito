package edu.uio.troletrace.shared.response;

import java.time.Instant;
import java.util.Map;

/**
 * Cuerpo de todas las respuestas de error de la API (400, 401, 403, 404, 409, 423, 500…), en un solo formato.
 *
 * @param status  código HTTP
 * @param error   nombre corto del error (VALIDACION, NO_AUTENTICADO, PROHIBIDO, NO_EXISTE, CONFLICTO…)
 * @param mensaje explicación para la persona
 * @param ruta    URL que falló
 * @param campos  errores por campo (sólo en 400 de validación): el front los muestra debajo de cada campo
 * @param detalle datos extra (intentos restantes, código de rechazo…)
 */
public record ApiError(Instant timestamp, int status, String error, String mensaje, String ruta,
                       Map<String, String> campos, Map<String, Object> detalle) {

    public static ApiError de(int status, String error, String mensaje, String ruta) {
        return new ApiError(Instant.now(), status, error, mensaje, ruta, null, null);
    }

    public ApiError conCampos(Map<String, String> c) {
        return new ApiError(timestamp, status, error, mensaje, ruta, c, detalle);
    }

    public ApiError conDetalle(Map<String, Object> d) {
        return new ApiError(timestamp, status, error, mensaje, ruta, campos, d);
    }
}
