package edu.uio.troletrace.abordaje.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * Entrada de POST /api/v1/abordajes: una unidad llega a una parada, bajan unos, suben otros y quedan
 * algunas personas esperando. Bean Validation es la segunda barrera (la primera es el formulario).
 */
public record AbordajeRequest(
        @NotNull(message = "Elige la unidad") Long unidadId,
        @NotNull(message = "Elige la parada") Long paradaId,
        @NotNull(message = "Indica cuántos suben") @Min(value = 0, message = "No puede ser negativo") @Max(value = 300, message = "Máximo 300 por parada") Integer suben,
        @NotNull(message = "Indica cuántos bajan") @Min(value = 0, message = "No puede ser negativo") @Max(value = 300, message = "Máximo 300 por parada") Integer bajan,
        @NotNull(message = "Indica cuántos quedan esperando") @Min(value = 0, message = "No puede ser negativo") @Max(value = 5000, message = "Máximo 5 000") Integer quedanEsperando,
        @NotNull(message = "Elige el sentido") @Pattern(regexp = "SN|NS", message = "El sentido es SN o NS") String sentido) {

    /** Validación cruzada: si nadie sube ni baja, no hubo abordaje. */
    @JsonIgnore
    @AssertTrue(message = "Registra al menos una persona que suba o baje")
    public boolean isHayMovimiento() {
        return suben == null || bajan == null || suben + bajan > 0;
    }
}
