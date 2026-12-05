package edu.uio.troletrace.usuario.service;

import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import edu.uio.troletrace.usuario.model.UsuarioAutenticado;
import edu.uio.troletrace.usuario.repository.UsuarioRepository;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * Traduce la sesión (cookie o HTTP Basic) al id del usuario en la base, para los recursos "míos"
 * (favoritas y avisos). Así ningún cliente puede leer o cambiar los datos de otra persona.
 */
@Component
public class SesionActual {

    private final UsuarioRepository usuarios;

    public SesionActual(UsuarioRepository usuarios) {
        this.usuarios = usuarios;
    }

    public Long usuarioId(Authentication auth) {
        if (auth.getPrincipal() instanceof UsuarioAutenticado u) return u.id();
        return usuarios.findByUsernameIgnoreCase(auth.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Usuario", auth.getName())).getId();
    }
}
