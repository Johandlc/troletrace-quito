package edu.uio.troletrace.estres.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Inicio de una prueba de estrés: cuántas lecturas se van a enviar (2 000, 5 000 o 10 000) y cuántas peticiones a la vez. */
public record IniciarEstresRequest(@NotNull Integer cantidad, @NotNull @Min(1) @Max(100) Integer concurrencia) {
}
