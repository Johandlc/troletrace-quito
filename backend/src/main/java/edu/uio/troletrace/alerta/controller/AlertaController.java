package edu.uio.troletrace.alerta.controller;

import edu.uio.troletrace.alerta.dto.AlertaDto;
import edu.uio.troletrace.alerta.service.AlertaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import java.util.List;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Capa de presentación REST (CRUD) de alertas de congestión por parada: /api/v1/alertas
 *   GET    /api/v1/alertas          listar
 *   GET    /api/v1/alertas/{id}     obtener
 *   POST   /api/v1/alertas          crear (201 · 400 · 409)
 *   PUT    /api/v1/alertas/{id}     reemplazar (validado)
 *   PATCH  /api/v1/alertas/{id}     actualizar campos sueltos
 *   DELETE /api/v1/alertas/{id}     eliminar
 * Permisos en SeguridadConfig (lectura según rol; escritura sólo ADMIN).
 *
 * SOLID: S (sólo HTTP) y D (depende de la interfaz AlertaService).
 */
@Tag(name = "Alertas")
@RestController
@RequestMapping("/api/v1/alertas")
public class AlertaController {

    private final AlertaService service;

    public AlertaController(AlertaService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<AlertaDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<AlertaDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<AlertaDto>> crear(@Valid @RequestBody AlertaDto dto) {
        AlertaDto creado = service.crear(dto);
        return Respuestas.creado("Alerta creada", creado, creado.id());
    }

    @PutMapping("/{id}")
    public ApiResponse<AlertaDto> reemplazar(@PathVariable Long id, @Valid @RequestBody AlertaDto dto) {
        return ApiResponse.ok("Alerta actualizada", service.reemplazar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<AlertaDto> actualizar(@PathVariable Long id, @RequestBody AlertaDto dto) {
        return ApiResponse.ok("Alerta actualizada", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
