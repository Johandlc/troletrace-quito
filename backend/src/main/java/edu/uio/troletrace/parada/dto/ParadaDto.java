package edu.uio.troletrace.parada.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * DTO de paradas y estaciones del corredor Trolebús: contrato JSON con el frontend y con Swagger.
 * Las fechas viajan como epoch millis. Bean Validation se aplica con @Valid en POST y PUT;
 * en PATCH los campos nulos se ignoran (actualización parcial).
 */
public record ParadaDto(
        Long id,
        @NotBlank @Size(max = 12) String codigo,
        @NotBlank @Size(max = 80) String nombre,
        @NotBlank @Pattern(regexp = "TERMINAL|ESTACION|PARADA") String tipo,
        @NotNull @Min(1) Integer orden,
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double latitud,
        @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitud,
        @DecimalMin("0") Double kmDesdeLabrador,
        @NotNull @Min(1) Integer capacidad,
        @NotBlank @Pattern(regexp = "NORTE|CENTRO|SUR") String sector,
        @Size(max = 160) String conexiones,
        Boolean activa,
        Long creadoEn,
        Long actualizadoEn) {
}
