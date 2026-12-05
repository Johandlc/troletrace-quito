package edu.uio.troletrace.favorita.controller;

import edu.uio.troletrace.favorita.dto.ParadaFavoritaDto;
import edu.uio.troletrace.favorita.service.ParadaFavoritaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.usuario.service.SesionActual;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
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
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ParadaFavoritaDto> agregar(@Valid @RequestBody ParadaFavoritaDto dto, Authentication auth) {
        return ApiResponse.ok("Parada guardada", service.agregar(sesion.usuarioId(auth), dto));
    }

    @Operation(summary = "Quita una parada de mis favoritas")
    @DeleteMapping("/mias/{paradaId}")
    public ApiResponse<Void> quitar(@PathVariable Long paradaId, Authentication auth) {
        service.quitarParada(sesion.usuarioId(auth), paradaId);
        return ApiResponse.ok("Parada quitada", null);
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
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ParadaFavoritaDto> crear(@Valid @RequestBody ParadaFavoritaDto dto) {
        return ApiResponse.ok("Favorita creada", service.crear(dto));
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
    public ApiResponse<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ApiResponse.ok("Eliminado", null);
    }
}
