package edu.uio.troletrace.simulacion.controller;

import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import edu.uio.troletrace.simulacion.dto.EjecutarSimulacionRequest;
import edu.uio.troletrace.simulacion.dto.PuntoSerieDto;
import edu.uio.troletrace.simulacion.dto.ResultadoSimulacionDto;
import edu.uio.troletrace.simulacion.service.MotorSimulacionService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Ejecución y reproducción de simulaciones (el CRUD de la tabla está en SimulacionController).
 *   POST /api/v1/simulaciones/ejecutar          genera 10 000 registros (o los indicados) y los guarda en PostgreSQL
 *   GET  /api/v1/simulaciones/{id}/serie?paso=15 serie agregada para animar el día en la UI
 */
@Tag(name = "Simulaciones")
@RestController
@RequestMapping("/api/v1/simulaciones")
public class SimulacionEjecucionController {

    private final MotorSimulacionService motor;

    public SimulacionEjecucionController(MotorSimulacionService motor) {
        this.motor = motor;
    }

    @PostMapping("/ejecutar")
    public ResponseEntity<ApiResponse<ResultadoSimulacionDto>> ejecutar(@Valid @RequestBody(required = false) EjecutarSimulacionRequest request) {
        EjecutarSimulacionRequest r = request == null ? new EjecutarSimulacionRequest(null, null, null, null, null, null) : request;
        ResultadoSimulacionDto creado = motor.ejecutar(r);
        return Respuestas.creadoEn("/api/v1/simulaciones", "Simulación completada", creado, creado.simulacion().id());
    }

    @GetMapping("/{id}/serie")
    public ApiResponse<List<PuntoSerieDto>> serie(@PathVariable Long id, @RequestParam(defaultValue = "15") int paso) {
        return ApiResponse.ok(motor.serie(id, paso));
    }
}
