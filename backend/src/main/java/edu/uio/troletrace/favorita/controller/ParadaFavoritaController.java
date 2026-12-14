package edu.uio.troletrace.favorita.controller;

import edu.uio.troletrace.favorita.dto.ParadaFavoritaDto;
import edu.uio.troletrace.favorita.service.ParadaFavoritaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import edu.uio.troletrace.usuario.service.SesionActual;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * Paradas favoritas.
 *   /api/v1/favoritas/mias…  → USUARIO o ADMIN, siempre sobre las propias (el id sale de la sesión).
 *   /api/v1/favoritas…       → CRUD completo, sólo ADMIN.
 */
@Tag(name = "Paradas favoritas")
@RestController
@RequestMapping("/api/v1/favoritas")
public class ParadaFavoritaController {

    private final ParadaFavoritaService service;
    private final SesionActual sesion;

    public ParadaFavoritaController(ParadaFavoritaService service, SesionActual sesion) {
        this.service = service;
        this.sesion = sesion;
    }

    @Operation(summary = "Mis paradas favoritas")
    @GetMapping("/mias")
    public ApiResponse<List<ParadaFavoritaDto>> mias(Authentication auth) {
        return ApiResponse.ok(service.mias(sesion.usuarioId(auth)));
    }

    @Operation(summary = "Agrega una parada a mis favoritas")
    @PostMapping("/mias")
    public ResponseEntity<ApiResponse<ParadaFavoritaDto>> agregar(@Valid @RequestBody ParadaFavoritaDto dto, Authentication auth) {
        ParadaFavoritaDto creado = service.agregar(sesion.usuarioId(auth), dto);
        return Respuestas.creado("Parada guardada", creado, creado.id());
    }

    @Operation(summary = "Quita una parada de mis favoritas")
    @DeleteMapping("/mias/{paradaId}")
    public ResponseEntity<Void> quitar(@PathVariable Long paradaId, Authentication auth) {
        service.quitarParada(sesion.usuarioId(auth), paradaId);
        return Respuestas.sinContenido();
    }

    @GetMapping
    public ApiResponse<List<ParadaFavoritaDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<ParadaFavoritaDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ParadaFavoritaDto>> crear(@Valid @RequestBody ParadaFavoritaDto dto) {
        ParadaFavoritaDto creado = service.crear(dto);
        return Respuestas.creado("Favorita creada", creado, creado.id());
    }

    @PutMapping("/{id}")
    public ApiResponse<ParadaFavoritaDto> reemplazar(@PathVariable Long id, @Valid @RequestBody ParadaFavoritaDto dto) {
        return ApiResponse.ok("Favorita actualizada", service.actualizar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<ParadaFavoritaDto> actualizar(@PathVariable Long id, @RequestBody ParadaFavoritaDto dto) {
        return ApiResponse.ok("Favorita actualizada", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
