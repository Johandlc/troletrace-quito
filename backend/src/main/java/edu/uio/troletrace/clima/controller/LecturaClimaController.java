package edu.uio.troletrace.clima.controller;

import edu.uio.troletrace.clima.dto.LecturaClimaDto;
import edu.uio.troletrace.clima.service.LecturaClimaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import java.util.List;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Capa de presentación REST (CRUD) de lecturas de clima de Quito traídas de la API externa Open-Meteo: /api/v1/clima
 *   GET    /api/v1/clima          listar
 *   GET    /api/v1/clima/{id}     obtener
 *   POST   /api/v1/clima          crear (201 · 400 · 409)
 *   PUT    /api/v1/clima/{id}     reemplazar (validado)
 *   PATCH  /api/v1/clima/{id}     actualizar campos sueltos
 *   DELETE /api/v1/clima/{id}     eliminar
 * Permisos en SeguridadConfig (lectura según rol; escritura sólo ADMIN).
 *
 * SOLID: S (sólo HTTP) y D (depende de la interfaz LecturaClimaService).
 */
@Tag(name = "Clima (Open-Meteo)")
@RestController
@RequestMapping("/api/v1/clima")
public class LecturaClimaController {

    private final LecturaClimaService service;

    public LecturaClimaController(LecturaClimaService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<LecturaClimaDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<LecturaClimaDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<LecturaClimaDto>> crear(@Valid @RequestBody LecturaClimaDto dto) {
        LecturaClimaDto creado = service.crear(dto);
        return Respuestas.creado("Lectura de clima creada", creado, creado.id());
    }

    @PutMapping("/{id}")
    public ApiResponse<LecturaClimaDto> reemplazar(@PathVariable Long id, @Valid @RequestBody LecturaClimaDto dto) {
        return ApiResponse.ok("Lectura de clima actualizada", service.reemplazar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<LecturaClimaDto> actualizar(@PathVariable Long id, @RequestBody LecturaClimaDto dto) {
        return ApiResponse.ok("Lectura de clima actualizada", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
