package edu.uio.troletrace.unidad.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * DTO de unidades (trolebuses eléctricos) de la flota: contrato JSON con el frontend y con Swagger.
 * Las fechas viajan como epoch millis. Bean Validation se aplica con @Valid en POST y PUT;
 * en PATCH los campos nulos se ignoran (actualización parcial).
 */
public record UnidadDto(
        Long id,
        @NotBlank @Size(max = 12) String codigo,
        @NotBlank @Size(max = 80) String modelo,
        @NotNull @Min(1) Integer capacidad,
        @NotBlank @Pattern(regexp = "OPERATIVA|MANTENIMIENTO|FUERA_SERVICIO") String estado,
        Long rutaId,
        Long paradaActualId,
        @Min(0) Integer ocupacion,
        @Min(1990) @Max(2100) Integer anio,
        Long creadoEn,
        Long actualizadoEn) {
}
