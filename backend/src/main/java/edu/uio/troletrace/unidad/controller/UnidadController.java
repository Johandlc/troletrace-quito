package edu.uio.troletrace.unidad.controller;

import edu.uio.troletrace.unidad.dto.UnidadDto;
import edu.uio.troletrace.unidad.service.UnidadService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import java.util.List;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Capa de presentación REST (CRUD) de unidades (trolebuses eléctricos) de la flota: /api/v1/unidades
 *   GET    /api/v1/unidades          listar
 *   GET    /api/v1/unidades/{id}     obtener
 *   POST   /api/v1/unidades          crear (201 · 400 · 409)
 *   PUT    /api/v1/unidades/{id}     reemplazar (validado)
 *   PATCH  /api/v1/unidades/{id}     actualizar campos sueltos
 *   DELETE /api/v1/unidades/{id}     eliminar
 * Permisos en SeguridadConfig (lectura según rol; escritura sólo ADMIN).
 *
 * SOLID: S (sólo HTTP) y D (depende de la interfaz UnidadService).
 */
@Tag(name = "Unidades")
@RestController
@RequestMapping("/api/v1/unidades")
public class UnidadController {

    private final UnidadService service;

    public UnidadController(UnidadService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<UnidadDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<UnidadDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<UnidadDto>> crear(@Valid @RequestBody UnidadDto dto) {
        UnidadDto creado = service.crear(dto);
        return Respuestas.creado("Unidad creada", creado, creado.id());
    }

    @PutMapping("/{id}")
    public ApiResponse<UnidadDto> reemplazar(@PathVariable Long id, @Valid @RequestBody UnidadDto dto) {
        return ApiResponse.ok("Unidad actualizada", service.reemplazar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<UnidadDto> actualizar(@PathVariable Long id, @RequestBody UnidadDto dto) {
        return ApiResponse.ok("Unidad actualizada", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
