package edu.uio.troletrace.reporte.service;

import edu.uio.troletrace.reporte.dto.ReporteAfluenciaDto;
import java.time.LocalDate;

public interface ReporteService {
    ReporteAfluenciaDto afluencia(LocalDate desde, LocalDate hasta, String fuente);
}
