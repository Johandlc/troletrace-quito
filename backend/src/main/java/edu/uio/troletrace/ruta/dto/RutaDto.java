package edu.uio.troletrace.ruta.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Digits;
import java.math.BigDecimal;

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
        @DecimalMin(value = "0.00", message = "La tarifa no puede ser negativa") @DecimalMax(value = "10.00", message = "La tarifa no puede pasar de USD 10")
        @Digits(integer = 8, fraction = 2, message = "Usa máximo 2 decimales") BigDecimal tarifa,
        Long creadoEn,
        Long actualizadoEn) {

    /** Validación cruzada: la ruta termina después de empezar. */
    @JsonIgnore
    @AssertTrue(message = "La hora de fin debe ser posterior a la de inicio")
    public boolean isHorarioValido() {
        return horaInicio == null || horaFin == null || horaFin.isAfter(horaInicio);
    }

    /** Validación cruzada: origen y destino son paradas distintas. */
    @JsonIgnore
    @AssertTrue(message = "El origen y el destino deben ser paradas distintas")
    public boolean isTramoValido() {
        return paradaOrigenId == null || !paradaOrigenId.equals(paradaDestinoId);
    }
}
