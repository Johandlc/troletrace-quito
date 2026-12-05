package edu.uio.troletrace.reporte.dto;

import java.util.List;

/**
 * Reporte de afluencia de un rango de fechas (hora de Quito), listo para exportar a Excel o PDF.
 *
 * @param porParada  una fila por parada: registros, promedio y máximo de personas, ocupación media y alertas
 * @param porHora    personas esperando en promedio por hora del día, sumando todas las paradas
 * @param porFuente  cuántos registros llegaron de cada fuente (MANUAL, SOAP, API_EXTERNA, SIMULACION)
 */
public record ReporteAfluenciaDto(String desde, String hasta, String fuente, long registros, long alertas,
                                  List<FilaParada> porParada, List<FilaHora> porHora, List<FilaFuente> porFuente) {

    public record FilaParada(Long paradaId, String codigo, String nombre, Integer orden, long registros, double promedio,
                             int maximo, double ocupacionMediaPct, long alertas) {
    }

    public record FilaHora(int hora, double promedioPersonas, long registros) {
    }

    public record FilaFuente(String fuente, long registros) {
    }
}
