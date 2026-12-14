package edu.uio.troletrace.shared.exception;

import edu.uio.troletrace.shared.response.ApiError;
import edu.uio.troletrace.usuario.exception.CredencialesInvalidasException;
import edu.uio.troletrace.usuario.exception.CuentaBloqueadaException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Traduce excepciones a respuestas HTTP con el formato ApiError, en un solo lugar.
 * (SOLID S y O: un tipo de error nuevo se agrega aquí sin tocar los controladores.)
 *
 *   400 VALIDACION (con errores por campo) · JSON mal formado · parámetro inválido
 *   401 CREDENCIALES   403 PROHIBIDO   404 NO_EXISTE   405 METODO   409 CONFLICTO (duplicado, regla de negocio
 *   o restricción UNIQUE/CHECK/FK de PostgreSQL)   415 MEDIO   423 BLOQUEADA   502 FUENTE_EXTERNA   500 INTERNO
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final Pattern RESTRICCION = Pattern.compile("constraint \"([^\"]+)\"");
    /** Mensajes legibles para las restricciones de la base (tercera barrera de validación). */
    private static final Map<String, String> RESTRICCIONES = Map.ofEntries(
            Map.entry("parada_codigo_key", "Ya existe una parada con ese código"),
            Map.entry("ruta_codigo_key", "Ya existe una ruta con ese código"),
            Map.entry("unidad_codigo_key", "Ya existe una unidad con ese código"),
            Map.entry("uq_usuario_username", "Ese nombre de usuario ya está en uso"),
            Map.entry("uq_usuario_correo", "Ese correo ya está registrado"),
            Map.entry("uq_afluencia_lectura", "Ya existe una lectura de esa parada en esa fecha y hora con la misma fuente"),
            Map.entry("ck_unidad_ocupacion", "La ocupación no puede superar la capacidad de la unidad"));

    private static ResponseEntity<ApiError> r(HttpStatus s, String error, String mensaje, HttpServletRequest req) {
        return ResponseEntity.status(s).body(ApiError.de(s.value(), error, mensaje, req.getRequestURI()));
    }

    @ExceptionHandler({ResourceNotFoundException.class, NoResourceFoundException.class})
    public ResponseEntity<ApiError> notFound(Exception ex, HttpServletRequest req) {
        return r(HttpStatus.NOT_FOUND, "NO_EXISTE", ex instanceof NoResourceFoundException ? "Ruta no encontrada" : ex.getMessage(), req);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> validation(MethodArgumentNotValidException ex, HttpServletRequest req) {
        Map<String, String> campos = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(e -> campos.putIfAbsent(e.getField(), e.getDefaultMessage()));
        ex.getBindingResult().getGlobalErrors().forEach(e -> campos.putIfAbsent(e.getObjectName(), e.getDefaultMessage()));
        ApiError e = ApiError.de(400, "VALIDACION", "Revisa los campos marcados", req.getRequestURI()).conCampos(campos);
        return ResponseEntity.badRequest().body(e);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class})
    public ResponseEntity<ApiError> badRequest(Exception ex, HttpServletRequest req) {
        String msg = ex instanceof MethodArgumentTypeMismatchException m ? "Parámetro '" + m.getName() + "' inválido"
                : ex instanceof MissingServletRequestParameterException m ? "Falta el parámetro '" + m.getParameterName() + "'"
                : "Cuerpo de la petición mal formado (revisa el JSON y los tipos de dato)";
        return r(HttpStatus.BAD_REQUEST, "PETICION_INVALIDA", msg, req);
    }

    @ExceptionHandler(CredencialesInvalidasException.class)
    public ResponseEntity<ApiError> credenciales(CredencialesInvalidasException ex, HttpServletRequest req) {
        Map<String, Object> d = new HashMap<>();
        d.put("intentosRestantes", ex.intentosRestantes());
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(ApiError.de(401, "CREDENCIALES", ex.getMessage(), req.getRequestURI()).conDetalle(d));
    }

    @ExceptionHandler(CuentaBloqueadaException.class)
    public ResponseEntity<ApiError> bloqueada(CuentaBloqueadaException ex, HttpServletRequest req) {
        Map<String, Object> d = new HashMap<>();
        d.put("hasta", ex.hasta() == null ? null : ex.hasta().toEpochMilli());
        return ResponseEntity.status(HttpStatus.LOCKED).body(ApiError.de(423, "BLOQUEADA", ex.getMessage(), req.getRequestURI()).conDetalle(d));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiError> forbidden(AccessDeniedException ex, HttpServletRequest req) {
        return r(HttpStatus.FORBIDDEN, "PROHIBIDO", "Tu rol no permite realizar esta acción", req);
    }

    /** 409: duplicado o regla de negocio violada (ConflictoException y BusinessException). */
    @ExceptionHandler({ConflictoException.class, BusinessException.class})
    public ResponseEntity<ApiError> conflict(RuntimeException ex, HttpServletRequest req) {
        return r(HttpStatus.CONFLICT, "CONFLICTO", ex.getMessage(), req);
    }

    /** Última barrera: PostgreSQL rechazó la fila por UNIQUE, CHECK o FK. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiError> integrity(DataIntegrityViolationException ex, HttpServletRequest req) {
        String texto = String.valueOf(ex.getMostSpecificCause().getMessage());
        Matcher m = RESTRICCION.matcher(texto);
        String nombre = m.find() ? m.group(1) : null;
        log.debug("Restricción de integridad {}", nombre, ex);
        String msg = nombre != null && RESTRICCIONES.containsKey(nombre) ? RESTRICCIONES.get(nombre)
                : texto.contains("foreign key") ? "El registro apunta a otro que no existe o tiene datos que dependen de él"
                : "El registro entra en conflicto con otro existente";
        Map<String, Object> d = new HashMap<>();
        if (nombre != null) d.put("restriccion", nombre);
        return ResponseEntity.status(HttpStatus.CONFLICT).body(ApiError.de(409, "CONFLICTO", msg, req.getRequestURI()).conDetalle(d));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiError> method(HttpRequestMethodNotSupportedException ex, HttpServletRequest req) {
        return r(HttpStatus.METHOD_NOT_ALLOWED, "METODO", "Método no permitido", req);
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ApiError> mediaType(HttpMediaTypeNotSupportedException ex, HttpServletRequest req) {
        return r(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "MEDIO", "Envía el cuerpo en JSON (Content-Type: application/json)", req);
    }

    @ExceptionHandler(IntegracionExternaException.class)
    public ResponseEntity<ApiError> external(IntegracionExternaException ex, HttpServletRequest req) {
        log.warn("Fuente externa no disponible: {}", ex.getMessage());
        return r(HttpStatus.BAD_GATEWAY, "FUENTE_EXTERNA", ex.getMessage(), req);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> generic(Exception ex, HttpServletRequest req) {
        log.error("Error no controlado", ex);
        return r(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNO", "Error interno del servidor", req);
    }
}
