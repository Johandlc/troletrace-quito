package edu.uio.troletrace.afluencia.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * DTO de registros de afluencia (personas esperando en cada parada): contrato JSON con el frontend y con Swagger.
 * Las fechas viajan como epoch millis. Bean Validation se aplica con @Valid en POST y PUT;
 * en PATCH los campos nulos se ignoran (actualización parcial).
 */
public record AfluenciaDto(
        Long id,
        @NotNull Long paradaId,
        Long registradoEn,
        @NotNull @Min(0) @Max(5000) Integer personasEspera,
        @Min(0) Integer ingresos,
        @Min(0) Integer salidas,
        @Pattern(regexp = "SN|NS") String sentido,
        @Pattern(regexp = "MANUAL|SOAP|API_EXTERNA|SIMULACION|MODELO") String fuente,
        Long simulacionId,
        Long cargaId,
        Long lecturaClimaId,
        Long creadoEn,
        Long actualizadoEn) {
}
