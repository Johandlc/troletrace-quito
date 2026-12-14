package edu.uio.troletrace.estres.controller;

import edu.uio.troletrace.estres.dto.FinalizarEstresRequest;
import edu.uio.troletrace.estres.dto.IniciarEstresRequest;
import edu.uio.troletrace.estres.dto.PruebaEstresDto;
import edu.uio.troletrace.estres.dto.RegistroEstresRequest;
import edu.uio.troletrace.estres.service.EstresService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.usuario.service.SesionActual;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Prueba de estrés con datos válidos (sólo ADMIN, por la regla /api/** de SeguridadConfig).
 *   POST   /api/v1/pruebas-estres                    {cantidad: 2000|5000|10000, concurrencia: 1-100} → 201
 *   POST   /api/v1/pruebas-estres/{id}/registros     una lectura → 201 guardada · 422 rechazada con su código
 *   PUT    /api/v1/pruebas-estres/{id}/finalizar     métricas del navegador → verificación en PostgreSQL
 *   GET    /api/v1/pruebas-estres                    historial
 *   GET    /api/v1/pruebas-estres/{id}
 *   DELETE /api/v1/pruebas-estres/{id}               borra la prueba y sus lecturas (cascada)
 */
@Tag(name = "Prueba de estrés")
@RestController
@RequestMapping("/api/v1/pruebas-estres")
public class EstresController {

    private final EstresService service;
    private final SesionActual sesion;

    public EstresController(EstresService service, SesionActual sesion) {
        this.service = service;
        this.sesion = sesion;
    }

    @Operation(summary = "Abre una prueba de estrés de 2 000, 5 000 o 10 000 lecturas")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<PruebaEstresDto> iniciar(@Valid @RequestBody IniciarEstresRequest r, Authentication auth) {
        return ApiResponse.ok("Prueba iniciada", service.iniciar(r.cantidad(), r.concurrencia(), sesion.usuarioId(auth)));
    }

    @Operation(summary = "Recibe una lectura de la prueba: la valida y la guarda en afluencia (fuente MODELO)")
    @PostMapping("/{id}/registros")
    public ResponseEntity<ApiResponse<Map<String, Object>>> registrar(@PathVariable long id, @Valid @RequestBody RegistroEstresRequest r) {
        EstresService.Resultado x = service.registrar(id, r);
        if (x.guardado()) return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("id", x.afluenciaId())));
        return ResponseEntity.unprocessableEntity().body(ApiResponse.error(x.mensaje(), Map.of("codigo", x.codigo())));
    }

    @Operation(summary = "Cierra la prueba: cuenta lo guardado en PostgreSQL y guarda las métricas")
    @PutMapping("/{id}/finalizar")
    public ApiResponse<PruebaEstresDto> finalizar(@PathVariable long id, @RequestBody FinalizarEstresRequest r) {
        return ApiResponse.ok(service.finalizar(id, r));
    }

    @GetMapping
    public ApiResponse<List<PruebaEstresDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<PruebaEstresDto> obtener(@PathVariable long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> eliminar(@PathVariable long id) {
        service.eliminar(id);
        return ApiResponse.ok("Prueba eliminada con sus lecturas", null);
    }
}
