package edu.uio.troletrace.usuario.controller;

import edu.uio.troletrace.shared.response.ApiResponse;
import edu.uio.troletrace.usuario.dto.LoginRequest;
import edu.uio.troletrace.usuario.dto.PortadaResponse;
import edu.uio.troletrace.usuario.dto.RegistroRequest;
import edu.uio.troletrace.usuario.dto.SesionResponse;
import edu.uio.troletrace.usuario.dto.TokenResponse;
import edu.uio.troletrace.usuario.dto.UsuarioRequest;
import edu.uio.troletrace.usuario.model.Rol;
import edu.uio.troletrace.usuario.repository.UsuarioRepository;
import edu.uio.troletrace.usuario.security.JwtService;
import edu.uio.troletrace.usuario.service.AuthService;
import edu.uio.troletrace.usuario.service.ResultadoAutenticacion;
import edu.uio.troletrace.usuario.service.UsuarioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Autenticación con JWT (sin sesión en el servidor).
 *
 *   POST /api/v1/auth/login      → 200 {token, sesion} · 400 datos inválidos · 401 credenciales · 423 bloqueada
 *   POST /api/v1/auth/registro   → 201 + Location, cuenta USUARIO creada y su token · 400 · 409 usuario o correo ya existe
 *   GET  /api/v1/auth/disponible?username=  → 200 {disponible} (validación asíncrona del formulario de registro)
 *   POST /api/v1/auth/logout     → 204 (el cliente borra su token; queda en la auditoría)
 *   GET  /api/v1/auth/me         → 200 usuario del token · 401 sin token
 *   GET  /api/v1/auth/portada    → 200 datos públicos del login
 *
 * SOLID: S (sólo HTTP; "¿credenciales válidas?" está en AuthServiceImpl y el token en JwtService) y D (interfaces).
 */
@Tag(name = "Autenticación")
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final UsuarioService usuarioService;
    private final UsuarioRepository usuarios;
    private final JwtService jwt;

    public AuthController(AuthService authService, UsuarioService usuarioService, UsuarioRepository usuarios, JwtService jwt) {
        this.authService = authService;
        this.usuarioService = usuarioService;
        this.usuarios = usuarios;
        this.jwt = jwt;
    }

    @Operation(summary = "Comprueba usuario y contraseña (BCrypt) y devuelve un JWT")
    @PostMapping("/login")
    public ApiResponse<TokenResponse> login(@Valid @RequestBody LoginRequest datos) {
        ResultadoAutenticacion r = authService.autenticar(datos.username(), datos.password());
        return ApiResponse.ok("Bienvenido, " + r.sesion().nombre(), token(r));
    }

    @Operation(summary = "Crea una cuenta de pasajero (rol USUARIO) y devuelve su JWT")
    @PostMapping("/registro")
    public ResponseEntity<ApiResponse<TokenResponse>> registro(@Valid @RequestBody RegistroRequest datos) {
        usuarioService.crear(new UsuarioRequest(datos.username(), datos.nombre(), datos.correo(), Rol.USUARIO.name(), datos.password()));
        ResultadoAutenticacion r = authService.iniciarRecienCreado(datos.username());
        return ResponseEntity.created(URI.create("/api/v1/auth/me"))
                .body(ApiResponse.ok("Cuenta creada. Bienvenido, " + r.sesion().nombre(), token(r)));
    }

    @Operation(summary = "¿Está libre este nombre de usuario? (se consulta mientras se escribe)")
    @GetMapping("/disponible")
    public ApiResponse<Map<String, Boolean>> disponible(@RequestParam String username) {
        String u = username.trim();
        boolean valido = u.matches("[A-Za-z0-9._-]{3,40}");
        return ApiResponse.ok(Map.of("disponible", valido && !usuarios.existsByUsernameIgnoreCase(u)));
    }

    @Operation(summary = "Cierra la sesión (el cliente descarta el token)")
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(Authentication auth) {
        if (auth != null) authService.registrarCierre(auth.getName());
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Usuario dueño del token")
    @GetMapping("/me")
    public ApiResponse<SesionResponse> me(Authentication auth) {
        return ApiResponse.ok(authService.sesion(auth.getName()));
    }

    @Operation(summary = "Datos públicos para la pantalla de login")
    @GetMapping("/portada")
    public ApiResponse<PortadaResponse> portada() {
        return ApiResponse.ok(authService.portada());
    }

    private TokenResponse token(ResultadoAutenticacion r) {
        return new TokenResponse(jwt.emitir(r.principal()), "Bearer", jwt.vencimiento().toEpochMilli(), r.sesion());
    }
}
