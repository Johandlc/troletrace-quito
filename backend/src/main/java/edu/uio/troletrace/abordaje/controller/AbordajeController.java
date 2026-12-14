package edu.uio.troletrace.abordaje.controller;

import edu.uio.troletrace.abordaje.dto.AbordajeDto;
import edu.uio.troletrace.abordaje.dto.AbordajeRequest;
import edu.uio.troletrace.abordaje.service.AbordajeService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Pagina;
import edu.uio.troletrace.shared.response.Respuestas;
import edu.uio.troletrace.usuario.service.SesionActual;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Abordajes (sólo ADMIN): la operación transaccional del negocio.
 *   POST /api/v1/abordajes        → 201 + Location · 400 datos inválidos · 404 unidad o parada · 409 sin cupo / unidad fuera de servicio
 *   GET  /api/v1/abordajes?unidadId=&pagina=&tamano=   → paginado en el servidor (X-Total-Count)
 *   GET  /api/v1/abordajes/{id}
 * Controller delgado: valida el DTO (@Valid) y delega en AbordajeService.
 */
@Tag(name = "Abordajes")
@RestController
@RequestMapping("/api/v1/abordajes")
public class AbordajeController {

    private final AbordajeService service;
    private final SesionActual sesion;

    public AbordajeController(AbordajeService service, SesionActual sesion) {
        this.service = service;
        this.sesion = sesion;
    }

    @Operation(summary = "Registra que una unidad recogió y dejó pasajeros en una parada (una sola transacción)")
    @PostMapping
    public ResponseEntity<ApiResponse<AbordajeDto>> registrar(@Valid @RequestBody AbordajeRequest r, Authentication auth) {
        AbordajeDto creado = service.registrar(r, sesion.usuarioId(auth));
        return Respuestas.creado("Abordaje registrado", creado, creado.id());
    }

    @GetMapping
    public ResponseEntity<ApiResponse<Pagina<AbordajeDto>>> listar(@RequestParam(required = false) Long unidadId,
                                                                  @RequestParam(defaultValue = "0") int pagina,
                                                                  @RequestParam(defaultValue = "20") int tamano) {
        Pagina<AbordajeDto> p = service.listar(unidadId, pagina, tamano);
        return ResponseEntity.ok().header("X-Total-Count", String.valueOf(p.total())).body(ApiResponse.ok(p));
    }

    @GetMapping("/{id}")
    public ApiResponse<AbordajeDto> obtener(@PathVariable long id) {
        return ApiResponse.ok(service.obtener(id));
    }
}
