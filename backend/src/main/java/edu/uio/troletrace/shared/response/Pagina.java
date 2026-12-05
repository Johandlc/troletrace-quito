package edu.uio.troletrace.shared.response;

import java.util.List;

/** Página de resultados para tablas grandes (p. ej. los 10 000 registros de afluencia de una simulación). */
public record Pagina<T>(List<T> contenido, long total, int pagina, int tamano) {
}
