package edu.uio.troletrace.aviso.controller;

import edu.uio.troletrace.aviso.dto.AvisoDto;
import edu.uio.troletrace.aviso.service.AvisoService;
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
 * Avisos de parada holgada.
 *   /api/v1/avisos/mios…  → USUARIO o ADMIN, sólo los propios.
 *   /api/v1/avisos…       → CRUD completo, sólo ADMIN.
 */
@Tag(name = "Avisos")
@RestController
@RequestMapping("/api/v1/avisos")
public class AvisoController {

    private final AvisoService service;
    private final SesionActual sesion;

    public AvisoController(AvisoService service, SesionActual sesion) {
        this.service = service;
        this.sesion = sesion;
    }

    @Operation(summary = "Mis avisos")
    @GetMapping("/mios")
    public ApiResponse<List<AvisoDto>> mios(Authentication auth) {
        return ApiResponse.ok(service.mios(sesion.usuarioId(auth)));
    }

    @PostMapping("/mios")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<AvisoDto> crearMio(@Valid @RequestBody AvisoDto dto, Authentication auth) {
        return ApiResponse.ok("Aviso creado", service.crearMio(sesion.usuarioId(auth), dto));
    }

    @PatchMapping("/mios/{id}")
    public ApiResponse<AvisoDto> actualizarMio(@PathVariable Long id, @RequestBody AvisoDto dto, Authentication auth) {
        return ApiResponse.ok("Aviso actualizado", service.actualizarMio(sesion.usuarioId(auth), id, dto));
    }

    @PostMapping("/mios/{id}/enviado")
    public ApiResponse<AvisoDto> enviado(@PathVariable Long id, Authentication auth) {
        return ApiResponse.ok(service.marcarEnviado(sesion.usuarioId(auth), id));
    }

    @DeleteMapping("/mios/{id}")
    public ApiResponse<Void> eliminarMio(@PathVariable Long id, Authentication auth) {
        service.eliminarMio(sesion.usuarioId(auth), id);
        return ApiResponse.ok("Aviso eliminado", null);
    }

    @GetMapping
    public ApiResponse<List<AvisoDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<AvisoDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<AvisoDto> crear(@Valid @RequestBody AvisoDto dto) {
        return ApiResponse.ok("Aviso creado", service.crear(dto));
    }

    @PutMapping("/{id}")
    public ApiResponse<AvisoDto> reemplazar(@PathVariable Long id, @Valid @RequestBody AvisoDto dto) {
        return ApiResponse.ok("Aviso actualizado", service.actualizar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<AvisoDto> actualizar(@PathVariable Long id, @RequestBody AvisoDto dto) {
        return ApiResponse.ok("Aviso actualizado", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return ApiResponse.ok("Eliminado", null);
    }
}
