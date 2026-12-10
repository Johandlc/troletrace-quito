package edu.uio.troletrace.alerta.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * DTO de alertas de congestión por parada: contrato JSON con el frontend y con Swagger.
 * Las fechas viajan como epoch millis. Bean Validation se aplica con @Valid en POST y PUT;
 * en PATCH los campos nulos se ignoran (actualización parcial).
 */
public record AlertaDto(
        Long id,
        @NotNull Long paradaId,
        @NotBlank @Pattern(regexp = "INFO|MEDIA|ALTA|CRITICA") String nivel,
        @NotBlank @Size(max = 300) String mensaje,
        @Min(0) Integer ocupacionPct,
        Boolean atendida,
        Long atendidaEn,
        Long afluenciaId,
        Long cargaId,
        Long creadoEn,
        Long actualizadoEn) {
}
