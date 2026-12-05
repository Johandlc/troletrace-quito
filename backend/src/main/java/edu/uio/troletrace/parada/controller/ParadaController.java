package edu.uio.troletrace.parada.controller;

import edu.uio.troletrace.parada.dto.ParadaDto;
import edu.uio.troletrace.parada.service.ParadaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import java.util.List;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/**
 * Capa de presentación REST (CRUD) de paradas y estaciones del corredor Trolebús: /api/v1/paradas
 *   GET    /api/v1/paradas          listar
 *   GET    /api/v1/paradas/{id}     obtener
 *   POST   /api/v1/paradas          crear (201 · 400 · 409)
 *   PUT    /api/v1/paradas/{id}     reemplazar (validado)
 *   PATCH  /api/v1/paradas/{id}     actualizar campos sueltos
 *   DELETE /api/v1/paradas/{id}     eliminar
 * Permisos en SeguridadConfig (lectura según rol; escritura sólo ADMIN).
 *
 * SOLID: S (sólo HTTP) y D (depende de la interfaz ParadaService).
 */
@Tag(name = "Paradas")
@RestController
@RequestMapping("/api/v1/paradas")
public class ParadaController {

    private final ParadaService service;

    public ParadaController(ParadaService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<ParadaDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<ParadaDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ParadaDto> crear(@Valid @RequestBody ParadaDto dto) {
        return ApiResponse.ok("Parada creada", service.crear(dto));
    }

    @PutMapping("/{id}")
    public ApiResponse<ParadaDto> reemplazar(@PathVariable Long id, @Valid @RequestBody ParadaDto dto) {
        return ApiResponse.ok("Parada actualizada", service.reemplazar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<ParadaDto> actualizar(@PathVariable Long id, @RequestBody ParadaDto dto) {
        return ApiResponse.ok("Parada actualizada", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ApiResponse.ok("Eliminado", null);
    }
}
