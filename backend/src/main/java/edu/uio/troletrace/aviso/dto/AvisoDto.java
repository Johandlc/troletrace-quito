package edu.uio.troletrace.aviso.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** DTO de avisos. Las horas van como "HH:mm" (franja en la que el aviso aplica; vacías = todo el día). */
public record AvisoDto(
        Long id,
        Long usuarioId,
        @NotNull Long paradaId,
        @NotNull @Min(5) @Max(150) Integer umbralPct,
        @Pattern(regexp = "([01]\\d|2[0-3]):[0-5]\\d") String horaDesde,
        @Pattern(regexp = "([01]\\d|2[0-3]):[0-5]\\d") String horaHasta,
        Boolean activo,
        Long ultimoEnvio,
        Long creadoEn,
        Long actualizadoEn) {
}
