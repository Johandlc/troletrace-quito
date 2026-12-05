package edu.uio.troletrace.movilidad.controller;

import edu.uio.troletrace.movilidad.dto.EstadoCorredorDto;
import edu.uio.troletrace.movilidad.dto.MapaCalorDto;
import edu.uio.troletrace.movilidad.dto.RecomendacionDto;
import edu.uio.troletrace.movilidad.dto.ResumenDto;
import edu.uio.troletrace.movilidad.service.MovilidadService;
import edu.uio.troletrace.shared.response.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * API pública (REST) para el usuario del Trolebús, sin login:
 *   GET /api/v1/movilidad/estado?minuto=&destinoId=           personas por parada, ocupación y minutos al destino
 *   GET /api/v1/movilidad/recomendacion?origenId=&lat=&lon=&destinoId=&minuto=&radio=
 *   GET /api/v1/movilidad/mapa-calor                         paradas × horas
 *   GET /api/v1/movilidad/resumen                            indicadores del tablero
 * minuto = minutos desde la medianoche (p. ej. 450 = 07:30). Sin destinoId el destino es El Labrador.
 */
@Tag(name = "Movilidad (USUARIO y ADMIN)")
@RestController
@RequestMapping("/api/v1/movilidad")
public class MovilidadController {

    private final MovilidadService service;

    public MovilidadController(MovilidadService service) {
        this.service = service;
    }

    @GetMapping("/estado")
    public ApiResponse<EstadoCorredorDto> estado(@RequestParam(required = false) Integer minuto,
                                                 @RequestParam(required = false) Long destinoId) {
        return ApiResponse.ok(service.estado(minuto, destinoId));
    }

    @GetMapping("/recomendacion")
    public ApiResponse<RecomendacionDto> recomendacion(@RequestParam(required = false) Long origenId,
                                                       @RequestParam(required = false) Double lat,
                                                       @RequestParam(required = false) Double lon,
                                                       @RequestParam(required = false) Long destinoId,
                                                       @RequestParam(required = false) Integer minuto,
                                                       @RequestParam(required = false) Integer radio) {
        return ApiResponse.ok(service.recomendar(origenId, lat, lon, destinoId, minuto, radio));
    }

    @GetMapping("/mapa-calor")
    public ApiResponse<MapaCalorDto> mapaCalor() {
        return ApiResponse.ok(service.mapaCalor());
    }

    @GetMapping("/resumen")
    public ApiResponse<ResumenDto> resumen() {
        return ApiResponse.ok(service.resumen());
    }
}
