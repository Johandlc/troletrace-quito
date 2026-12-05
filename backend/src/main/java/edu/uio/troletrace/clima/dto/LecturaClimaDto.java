package edu.uio.troletrace.clima.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/**
 * DTO de lecturas de clima de Quito traídas de la API externa Open-Meteo: contrato JSON con el frontend y con Swagger.
 * Las fechas viajan como epoch millis. Bean Validation se aplica con @Valid en POST y PUT;
 * en PATCH los campos nulos se ignoran (actualización parcial).
 */
public record LecturaClimaDto(
        Long id,
        Long registradoEn,
        @DecimalMin("-20") @DecimalMax("45") Double temperatura,
        @DecimalMin("0") Double precipitacion,
        @Min(0) @Max(100) Integer probabilidadLluvia,
        Integer codigoTiempo,
        @Size(max = 60) String descripcion,
        @Size(max = 40) String fuente,
        Long creadoEn,
        Long actualizadoEn) {
}
