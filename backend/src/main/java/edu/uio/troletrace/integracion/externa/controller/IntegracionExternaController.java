package edu.uio.troletrace.integracion.externa.controller;

import edu.uio.troletrace.clima.dto.LecturaClimaDto;
import edu.uio.troletrace.integracion.externa.dto.ResultadoSincronizacionDto;
import edu.uio.troletrace.integracion.externa.service.SincronizacionExternaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Integración REST con APIs externas:
 *   POST /api/v1/integracion/externa/clima/sincronizar     Open-Meteo → lectura_clima
 *   POST /api/v1/integracion/externa/sensores/sincronizar  API de sensores → afluencia
 * Un fallo del proveedor llega como 502 (GlobalExceptionHandler → IntegracionExternaException).
 */
@Tag(name = "Integración externa (REST)")
@RestController
@RequestMapping("/api/v1/integracion/externa")
public class IntegracionExternaController {

    private final SincronizacionExternaService service;

    public IntegracionExternaController(SincronizacionExternaService service) {
        this.service = service;
    }

    @PostMapping("/clima/sincronizar")
    public ApiResponse<LecturaClimaDto> clima() {
        return ApiResponse.ok("Clima sincronizado", service.sincronizarClima());
    }

    @PostMapping("/sensores/sincronizar")
    public ApiResponse<ResultadoSincronizacionDto> sensores() {
        return ApiResponse.ok("Sensores sincronizados", service.sincronizarSensores());
    }
}
