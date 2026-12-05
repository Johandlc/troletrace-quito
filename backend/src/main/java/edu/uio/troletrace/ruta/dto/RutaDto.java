package edu.uio.troletrace.ruta.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;

/**
 * DTO de circuitos del Trolebús (C1, C2, C4, C6…): contrato JSON con el frontend y con Swagger.
 * Las fechas viajan como epoch millis. Bean Validation se aplica con @Valid en POST y PUT;
 * en PATCH los campos nulos se ignoran (actualización parcial).
 */
public record RutaDto(
        Long id,
        @NotBlank @Size(max = 10) String codigo,
        @NotBlank @Size(max = 80) String nombre,
        @Size(max = 250) String descripcion,
        @NotNull Long paradaOrigenId,
        @NotNull Long paradaDestinoId,
        @Pattern(regexp = "#[0-9A-Fa-f]{6}") String color,
        @NotNull @Min(1) @Max(120) Integer frecuenciaMin,
        @NotNull LocalTime horaInicio,
        @NotNull LocalTime horaFin,
        @DecimalMin("5") @DecimalMax("60") Double velocidadKmh,
        Boolean activa,
        Long creadoEn,
        Long actualizadoEn) {
}
