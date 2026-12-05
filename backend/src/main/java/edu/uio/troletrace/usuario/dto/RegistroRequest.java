package edu.uio.troletrace.usuario.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * "Crear cuenta" desde la pantalla de login: cualquier pasajero se registra y queda con el rol USUARIO.
 * Misma política de contraseña que el alta hecha por el administrador.
 */
public record RegistroRequest(
        @NotBlank @Size(min = 3, max = 40) @Pattern(regexp = "[A-Za-z0-9._-]+", message = "Sólo letras, números, punto, guion y guion bajo") String username,
        @NotBlank @Size(max = 120) String nombre,
        @Email @Size(max = 120) String correo,
        @NotBlank @Size(min = 8, max = 100) @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "Debe tener al menos una letra y un número") String password) {
}
