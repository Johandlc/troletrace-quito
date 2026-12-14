package edu.uio.troletrace.auditoria.controller;

import edu.uio.troletrace.auditoria.dto.ActividadDto;
import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * CRUD de la pista de auditoría (tabla actividad): /api/v1/auditoria/actividad
 *   GET (últimos 500) · GET /{id} · POST (nota manual) · PATCH /{id} · DELETE /{id}
 * SOLID: S (sólo HTTP) y D (depende de ActividadService).
 */
@Tag(name = "Auditoría")
@RestController
@RequestMapping("/api/v1/auditoria/actividad")
public class ActividadController {

    private final ActividadService service;

    public ActividadController(ActividadService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<ActividadDto>> listar() {
        return ApiResponse.ok(service.recientes());
    }

    @GetMapping("/{id}")
    public ApiResponse<ActividadDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ActividadDto>> crear(@Valid @RequestBody ActividadDto dto) {
        ActividadDto creado = service.crear(dto);
        return Respuestas.creado("Nota registrada", creado, creado.id());
    }

    @PatchMapping("/{id}")
    public ApiResponse<ActividadDto> actualizar(@PathVariable Long id, @RequestBody ActividadDto dto) {
        return ApiResponse.ok(service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
