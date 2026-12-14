package edu.uio.troletrace.afluencia.controller;

import edu.uio.troletrace.afluencia.dto.AfluenciaDto;
import edu.uio.troletrace.afluencia.service.AfluenciaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import edu.uio.troletrace.shared.response.Pagina;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Capa de presentación REST (CRUD) de registros de afluencia (personas esperando en cada parada): /api/v1/afluencias
 *   GET    /api/v1/afluencias          listar
 *   GET    /api/v1/afluencias/{id}     obtener
 *   POST   /api/v1/afluencias          crear (201 · 400 · 409)
 *   PUT    /api/v1/afluencias/{id}     reemplazar (validado)
 *   PATCH  /api/v1/afluencias/{id}     actualizar campos sueltos
 *   DELETE /api/v1/afluencias/{id}     eliminar
 * Permisos en SeguridadConfig (lectura según rol; escritura sólo ADMIN).
 *
 * SOLID: S (sólo HTTP) y D (depende de la interfaz AfluenciaService).
 */
@Tag(name = "Afluencia")
@RestController
@RequestMapping("/api/v1/afluencias")
public class AfluenciaController {

    private final AfluenciaService service;

    public AfluenciaController(AfluenciaService service) {
        this.service = service;
    }

    /** Paginado en el servidor (nunca se envían las 50 000 filas al navegador); el total viaja en X-Total-Count. */
    @GetMapping
    public ResponseEntity<ApiResponse<Pagina<AfluenciaDto>>> listar(@RequestParam(required = false) Long paradaId,
                                                                   @RequestParam(required = false) String fuente,
                                                                   @RequestParam(defaultValue = "0") int pagina,
                                                                   @RequestParam(defaultValue = "50") int tamano) {
        Pagina<AfluenciaDto> p = service.listar(paradaId, fuente, pagina, tamano);
        return ResponseEntity.ok().header("X-Total-Count", String.valueOf(p.total())).body(ApiResponse.ok(p));
    }

    @GetMapping("/{id}")
    public ApiResponse<AfluenciaDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<AfluenciaDto>> crear(@Valid @RequestBody AfluenciaDto dto) {
        AfluenciaDto creado = service.crear(dto);
        return Respuestas.creado("Registro de afluencia creado", creado, creado.id());
    }

    @PutMapping("/{id}")
    public ApiResponse<AfluenciaDto> reemplazar(@PathVariable Long id, @Valid @RequestBody AfluenciaDto dto) {
        return ApiResponse.ok("Registro de afluencia actualizado", service.reemplazar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<AfluenciaDto> actualizar(@PathVariable Long id, @RequestBody AfluenciaDto dto) {
        return ApiResponse.ok("Registro de afluencia actualizado", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
