package edu.uio.troletrace.usuario.service;

import edu.uio.troletrace.usuario.dto.PortadaResponse;
import edu.uio.troletrace.usuario.dto.SesionResponse;

/**
 * Reglas de autenticación del CRM.
 *
 * Conexión: AuthController la usa; AuthServiceImpl la implementa con UsuarioRepository y BCrypt.
 *
 * SOLID:
 *  - S: decide si unas credenciales son válidas y aplica el bloqueo; no sabe de HTTP ni de cookies
 *    (la sesión la maneja el controlador, igual que en el proyecto de referencia).
 *  - D: el controlador depende de esta interfaz.
 */
public interface AuthService {

    /**
     * Valida usuario y clave.
     * @throws edu.uio.troletrace.usuario.exception.CredencialesInvalidasException si no coinciden
     * @throws edu.uio.troletrace.usuario.exception.CuentaBloqueadaException si está bloqueada o inactiva
     */
    ResultadoAutenticacion autenticar(String username, String password);

    /**
     * Abre la sesión de una cuenta que se acaba de crear en esta misma petición (registro). No vuelve a comprobar
     * la clave con BCrypt: se acaba de calcular su hash, y repetirlo duplicaba el costo de cada registro
     * (la prueba de sobrecarga con 600 registros en 15 s lo mostró como el cuello de botella).
     */
    ResultadoAutenticacion iniciarRecienCreado(String username);

    /** Datos actualizados de la sesión del usuario indicado. */
    SesionResponse sesion(String username);

    /** Información pública para la pantalla de login. */
    PortadaResponse portada();

    /** Registra el cierre de sesión en la auditoría. */
    void registrarCierre(String username);
}
