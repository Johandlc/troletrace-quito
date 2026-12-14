package edu.uio.troletrace.carga.controller;

import edu.uio.troletrace.carga.dto.CargaDto;
import edu.uio.troletrace.carga.dto.CargaErrorDto;
import edu.uio.troletrace.carga.service.CargaService;
import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.shared.response.Respuestas;
import edu.uio.troletrace.shared.response.Pagina;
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
 * Cargas masivas de afluencia (sólo ADMIN).
 * Las cargas llegan del sistema externo por SOAP (EnviarLote); aquí el front principal ve su reporte por REST.
 *   GET    /api/v1/cargas            historial
 *   GET    /api/v1/cargas/{id}       avance y resultado: guardados, rechazados y rechazos por código
 *   GET    /api/v1/cargas/{id}/errores?codigo=&pagina=&tamano=   registros rechazados con su motivo
 *   PATCH  /api/v1/cargas/{id}       editar la nota
 *   DELETE /api/v1/cargas/{id}       borra la carga y, en cascada, sus registros, alertas y errores
 */
@Tag(name = "Cargas de datos")
@RestController
@RequestMapping("/api/v1/cargas")
public class CargaController {

    private final CargaService service;
    private final SesionActual sesion;

    public CargaController(CargaService service, SesionActual sesion) {
        this.service = service;
        this.sesion = sesion;
    }


    @GetMapping
    public ApiResponse<List<CargaDto>> listar() {
        return ApiResponse.ok(service.listar());
    }

    @GetMapping("/{id}")
    public ApiResponse<CargaDto> obtener(@PathVariable Long id) {
        return ApiResponse.ok(service.obtener(id));
    }

    @GetMapping("/{id}/errores")
    public ApiResponse<Pagina<CargaErrorDto>> errores(@PathVariable Long id, @RequestParam(required = false) String codigo,
                                                     @RequestParam(defaultValue = "0") int pagina, @RequestParam(defaultValue = "50") int tamano) {
        return ApiResponse.ok(service.errores(id, codigo, pagina, tamano));
    }

    @PutMapping("/{id}")
    public ApiResponse<CargaDto> reemplazar(@PathVariable Long id, @RequestBody CargaDto dto) {
        return ApiResponse.ok("Carga actualizada", service.actualizar(id, dto));
    }

    @PatchMapping("/{id}")
    public ApiResponse<CargaDto> actualizar(@PathVariable Long id, @RequestBody CargaDto dto) {
        return ApiResponse.ok("Carga actualizada", service.actualizar(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        service.eliminar(id);
        return Respuestas.sinContenido();
    }
}
