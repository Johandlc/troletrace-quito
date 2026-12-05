package edu.uio.troletrace.usuario.dto;

/** Cuenta de demostración listada en la pantalla de login (sólo si troletrace.seguridad.cuentas-demo=true). */
public record CuentaDemoDto(String username, String password, String rol, String descripcion) {
}
