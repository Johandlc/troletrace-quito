package edu.uio.troletrace.usuario.config;

import edu.uio.troletrace.shared.response.ApiError;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Respuestas JSON (ApiError) de la capa de seguridad, antes de llegar a un controlador:
 *   401 NO_AUTENTICADO → no hay token (o no es válido)       403 PROHIBIDO → el rol no tiene permiso
 */
@Component
public class RespuestaSeguridadJson implements AuthenticationEntryPoint, AccessDeniedHandler {

    private final JsonMapper json;

    public RespuestaSeguridadJson(JsonMapper json) {
        this.json = json;
    }

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response, AuthenticationException e) throws IOException {
        escribir(request, response, HttpServletResponse.SC_UNAUTHORIZED, "NO_AUTENTICADO", "Inicia sesión para continuar (falta el token)");
    }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, AccessDeniedException e) throws IOException {
        escribir(request, response, HttpServletResponse.SC_FORBIDDEN, "PROHIBIDO", "Tu rol no permite realizar esta acción");
    }

    public void escribir(HttpServletRequest request, HttpServletResponse response, int status, String error, String mensaje) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        if (status == HttpServletResponse.SC_UNAUTHORIZED) response.setHeader("WWW-Authenticate", "Bearer");
        json.writeValue(response.getOutputStream(), ApiError.de(status, error, mensaje, request.getRequestURI()));
    }
}
