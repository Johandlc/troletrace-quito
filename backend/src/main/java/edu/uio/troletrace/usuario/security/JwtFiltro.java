package edu.uio.troletrace.usuario.security;

import edu.uio.troletrace.usuario.config.RespuestaSeguridadJson;
import edu.uio.troletrace.usuario.model.UsuarioAutenticado;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Filtro JWT: corre una vez en cada petición antes de las reglas de SeguridadConfig.
 *  · Sin cabecera Authorization → sigue sin usuario; si la ruta lo exige, SeguridadConfig responde 401.
 *  · "Authorization: Bearer <token>" válido → deja al usuario y su rol en el SecurityContext (403 si el rol no alcanza).
 *  · Token alterado, mal formado o vencido → 401 inmediato con el motivo.
 * EventSource (avisos en vivo, GET /api/v1/eventos) no puede enviar cabeceras: ahí el token viaja en ?token=.
 */
@Component
public class JwtFiltro extends OncePerRequestFilter {

    private final JwtService jwt;
    private final RespuestaSeguridadJson respuestas;

    public JwtFiltro(JwtService jwt, RespuestaSeguridadJson respuestas) {
        this.jwt = jwt;
        this.respuestas = respuestas;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain cadena) throws ServletException, IOException {
        String token = null;
        String cabecera = req.getHeader("Authorization");
        if (cabecera != null && cabecera.regionMatches(true, 0, "Bearer ", 0, 7)) token = cabecera.substring(7).trim();
        else if ("GET".equals(req.getMethod()) && "/api/v1/eventos".equals(req.getRequestURI())) token = req.getParameter("token");

        if (token != null && !token.isEmpty()) {
            try {
                UsuarioAutenticado u = jwt.verificar(token);
                var auth = UsernamePasswordAuthenticationToken.authenticated(u, null, List.of(new SimpleGrantedAuthority(u.rol().autoridad())));
                var contexto = SecurityContextHolder.createEmptyContext();
                contexto.setAuthentication(auth);
                SecurityContextHolder.setContext(contexto);
            } catch (JwtService.TokenInvalidoException e) {
                SecurityContextHolder.clearContext();
                respuestas.escribir(req, res, HttpServletResponse.SC_UNAUTHORIZED, "TOKEN_INVALIDO", e.getMessage());
                return;
            }
        }
        cadena.doFilter(req, res);
    }
}
