package edu.uio.troletrace.simulacion.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * DTO de lotes de simulación de afluencia: contrato JSON con el frontend y con Swagger.
 * Las fechas viajan como epoch millis. Bean Validation se aplica con @Valid en POST y PUT;
 * en PATCH los campos nulos se ignoran (actualización parcial).
 */
public record SimulacionDto(
        Long id,
        @NotBlank @Size(max = 100) String nombre,
        @NotNull @Min(1) @Max(200000) Integer cantidad,
        Long semilla,
        LocalDate fechaBase,
        @DecimalMin("0.5") @DecimalMax("2.0") Double factorLluvia,
        @Pattern(regexp = "PENDIENTE|COMPLETADA|FALLIDA") String estado,
        @Min(0) Integer registrosGenerados,
        Long duracionMs,
        Long creadoEn,
        Long actualizadoEn) {
}
