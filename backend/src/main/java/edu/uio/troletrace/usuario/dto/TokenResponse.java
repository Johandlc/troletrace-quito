package edu.uio.troletrace.usuario.dto;

/**
 * Respuesta de login y registro: el JWT y los datos de la cuenta.
 * El front guarda el token y lo envía en cada petición como "Authorization: Bearer <token>".
 *
 * @param expiraEn epoch millis en que vence el token
 */
public record TokenResponse(String token, String tipo, Long expiraEn, SesionResponse sesion) {
}
