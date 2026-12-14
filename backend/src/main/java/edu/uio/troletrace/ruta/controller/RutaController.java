package edu.uio.troletrace.ruta.controller;

import edu.uio.troletrace.ruta.dto.RutaDto;
import edu.uio.troletrace.ruta.service.RutaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import java.util.List;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Capa de presentación REST (CRUD) de circuitos del Trolebús (C1, C2, C4, C6…): /api/v1/rutas
 *   GET    /api/v1/rutas          listar
 *   GET    /api/v1/rutas/{id}     obtener
 *   POST   /api/v1/rutas          crear (201 · 400 · 409)
 *   PUT    /api/v1/rutas/{id}     reemplazar (validado)
 *   PATCH  /api/v1/rutas/{id}     actualizar campos sueltos
 *   DELETE /api/v1/rutas/{id}     eliminar
 * Permisos en SeguridadConfig (lectura según rol; escritura sólo ADMIN).
 *
 * SOLID: S (sólo HTTP) y D (depende de la interfaz RutaService).
 */
@Tag(name = "Rutas")
@RestController
@RequestMapping("/api/v1/rutas")
public class RutaController {

    private final RutaService service;

    public RutaController(RutaService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<RutaDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<RutaDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<RutaDto>> crear(@Valid @RequestBody RutaDto dto) {
        RutaDto creado = service.crear(dto);
        return Respuestas.creado("Ruta creada", creado, creado.id());
    }

    @PutMapping("/{id}")
    public ApiResponse<RutaDto> reemplazar(@PathVariable Long id, @Valid @RequestBody RutaDto dto) {
        return ApiResponse.ok("Ruta actualizada", service.reemplazar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<RutaDto> actualizar(@PathVariable Long id, @RequestBody RutaDto dto) {
        return ApiResponse.ok("Ruta actualizada", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
