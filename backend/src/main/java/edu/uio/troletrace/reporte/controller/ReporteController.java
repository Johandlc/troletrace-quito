package edu.uio.troletrace.reporte.controller;

import edu.uio.troletrace.reporte.dto.ReporteAfluenciaDto;
import edu.uio.troletrace.reporte.service.ReporteService;
import edu.uio.troletrace.shared.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Reportes para el administrador (GET /api/v1/reportes/afluencia?desde=2026-12-01&hasta=2026-12-05&fuente=MANUAL). */
@Tag(name = "Reportes")
@RestController
@RequestMapping("/api/v1/reportes")
public class ReporteController {

    private final ReporteService service;

    public ReporteController(ReporteService service) {
        this.service = service;
    }

    @Operation(summary = "Afluencia agregada por parada, por hora y por fuente")
    @GetMapping("/afluencia")
    public ApiResponse<ReporteAfluenciaDto> afluencia(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
                                                      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
                                                      @RequestParam(required = false) String fuente) {
        return ApiResponse.ok(service.afluencia(desde, hasta, fuente));
    }
}
