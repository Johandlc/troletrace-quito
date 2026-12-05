package edu.uio.troletrace.simulacion.controller;

import edu.uio.troletrace.simulacion.dto.SimulacionDto;
import edu.uio.troletrace.simulacion.service.SimulacionService;
import edu.uio.troletrace.shared.response.ApiResponse;
import java.util.List;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/**
 * Capa de presentación REST (CRUD) de lotes de simulación de afluencia: /api/v1/simulaciones
 *   GET    /api/v1/simulaciones          listar
 *   GET    /api/v1/simulaciones/{id}     obtener
 *   POST   /api/v1/simulaciones          crear (201 · 400 · 409)
 *   PUT    /api/v1/simulaciones/{id}     reemplazar (validado)
 *   PATCH  /api/v1/simulaciones/{id}     actualizar campos sueltos
 *   DELETE /api/v1/simulaciones/{id}     eliminar
 * Permisos en SeguridadConfig (lectura según rol; escritura sólo ADMIN).
 *
 * SOLID: S (sólo HTTP) y D (depende de la interfaz SimulacionService).
 */
@Tag(name = "Simulaciones")
@RestController
@RequestMapping("/api/v1/simulaciones")
public class SimulacionController {

    private final SimulacionService service;

    public SimulacionController(SimulacionService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<SimulacionDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<SimulacionDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<SimulacionDto> crear(@Valid @RequestBody SimulacionDto dto) {
        return ApiResponse.ok("Simulación creada", service.crear(dto));
    }

    @PutMapping("/{id}")
    public ApiResponse<SimulacionDto> reemplazar(@PathVariable Long id, @Valid @RequestBody SimulacionDto dto) {
        return ApiResponse.ok("Simulación actualizada", service.reemplazar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<SimulacionDto> actualizar(@PathVariable Long id, @RequestBody SimulacionDto dto) {
        return ApiResponse.ok("Simulación actualizada", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ApiResponse.ok("Eliminado", null);
    }
}
