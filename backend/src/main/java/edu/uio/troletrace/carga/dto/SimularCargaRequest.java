package edu.uio.troletrace.carga.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Pedido de simulación de carga SOAP: 2 000, 5 000, 10 000 o 100 000 registros, con un porcentaje de registros
 * deliberadamente malos (0–30 %) para comprobar que se rechazan y se informan.
 */
public record SimularCargaRequest(@NotNull Integer cantidad, @Min(0) @Max(30) Integer porcentajeErrores) {
}
