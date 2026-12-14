package edu.uio.troletrace.estres.controller;

import edu.uio.troletrace.estres.dto.FinalizarEstresRequest;
import edu.uio.troletrace.estres.dto.IniciarEstresRequest;
import edu.uio.troletrace.estres.dto.PruebaEstresDto;
import edu.uio.troletrace.estres.dto.RegistroEstresRequest;
import edu.uio.troletrace.estres.service.EstresService;
import edu.uio.troletrace.shared.response.ApiError;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import edu.uio.troletrace.usuario.service.SesionActual;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.net.URI;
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
 *   POST   /api/v1/pruebas-estres/{id}/registros     una lectura → 201 guardada · 409 rechazada con su código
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
    public ResponseEntity<ApiResponse<PruebaEstresDto>> iniciar(@Valid @RequestBody IniciarEstresRequest r, Authentication auth) {
        PruebaEstresDto creado = service.iniciar(r.cantidad(), r.concurrencia(), sesion.usuarioId(auth));
        return Respuestas.creado("Prueba iniciada", creado, creado.id());
    }

    @Operation(summary = "Recibe una lectura de la prueba: la valida y la guarda en afluencia (fuente MODELO)")
    @PostMapping("/{id}/registros")
    public ResponseEntity<?> registrar(@PathVariable long id, @Valid @RequestBody RegistroEstresRequest r, HttpServletRequest req) {
        EstresService.Resultado x = service.registrar(id, r);
        if (x.guardado())
            return ResponseEntity.created(URI.create("/api/v1/afluencias/" + x.afluenciaId())).body(ApiResponse.ok(Map.of("id", x.afluenciaId())));
        // 409: la lectura viola una regla (duplicada, fuera de horario…); el motivo va en detalle.codigo
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiError.de(409, "CONFLICTO", x.mensaje(), req.getRequestURI()).conDetalle(Map.of("codigo", x.codigo())));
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
    public ResponseEntity<Void> eliminar(@PathVariable long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
