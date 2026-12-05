package edu.uio.troletrace.auditoria.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Evento de la pista de auditoría. En POST/PUT sólo se usan texto y tono (el id, la fecha y el usuario
 * los pone el servidor).
 */
public record ActividadDto(String id, Long fecha, @NotBlank @Size(max = 400) String texto,
                           @Pattern(regexp = "int|ext|danger|neutral") String tono, String usuario) {
}
