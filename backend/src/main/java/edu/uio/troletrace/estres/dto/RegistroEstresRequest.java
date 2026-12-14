package edu.uio.troletrace.estres.dto;

import jakarta.validation.constraints.NotNull;

/** Una lectura de afluencia enviada durante la prueba (una por petición HTTP). Fechas en epoch millis. */
public record RegistroEstresRequest(@NotNull Integer fila, @NotNull Long paradaId, @NotNull Long registradoEn,
                                    Integer personasEspera, Integer ingresos, Integer salidas, String sentido) {
}
