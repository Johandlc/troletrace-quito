package edu.uio.troletrace.parada.controller;

import edu.uio.troletrace.parada.dto.ParadaDto;
import edu.uio.troletrace.parada.service.ParadaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import java.util.List;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
    public ResponseEntity<ApiResponse<ParadaDto>> crear(@Valid @RequestBody ParadaDto dto) {
        ParadaDto creado = service.crear(dto);
        return Respuestas.creado("Parada creada", creado, creado.id());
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
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
