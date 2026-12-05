package edu.uio.troletrace.favorita.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * DTO de favoritas. En /mias el usuarioId lo pone el backend con la sesión (el que envíe el cliente se ignora);
 * en el CRUD del administrador se puede indicar.
 */
public record ParadaFavoritaDto(
        Long id,
        Long usuarioId,
        @NotNull Long paradaId,
        @Size(max = 40) String alias,
        Long creadoEn,
        Long actualizadoEn) {
}
