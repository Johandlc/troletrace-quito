package edu.uio.troletrace.simulacion.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * Petición para ejecutar una simulación. Todos los campos son opcionales:
 * por defecto 10 000 registros para el día de hoy (hora de Quito), sin lluvia, reemplazando simulaciones anteriores.
 */
public record EjecutarSimulacionRequest(
        @Size(max = 100) String nombre,
        @Min(100) @Max(200000) Integer cantidad,
        Long semilla,
        LocalDate fechaBase,
        @DecimalMin("0.5") @DecimalMax("2.0") Double factorLluvia,
        Boolean reemplazarAnteriores) {
}
