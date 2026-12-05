package edu.uio.troletrace.usuario.dto;

import java.util.List;

/**
 * Información pública para la pantalla de login: paradas activas y registros de afluencia guardados
 * en PostgreSQL y, en desarrollo, las cuentas de demostración.
 */
public record PortadaResponse(Integer paradasActivas, Long registrosAfluencia, List<CuentaDemoDto> cuentasDemo) {
}
