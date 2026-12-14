package edu.uio.troletrace.usuario.config;

import edu.uio.troletrace.usuario.security.JwtFiltro;
import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Composition root de la seguridad: API sin estado con JWT.
 *
 * Cada petición trae "Authorization: Bearer <token>"; JwtFiltro lo verifica antes de estas reglas.
 * Sin sesión ni cookies, así que no hace falta CSRF (un sitio ajeno no puede leer ni enviar el token).
 *
 * Matriz de permisos (401 = sin token o token inválido, 403 = el rol no alcanza):
 * ┌──────────────────────────────────────────────────────────────┬─────────┬─────────┬───────┐
 * │ Ruta                                                         │ Público │ USUARIO │ ADMIN │
 * ├──────────────────────────────────────────────────────────────┼─────────┼─────────┼───────┤
 * │ POST /auth/login · /auth/registro · GET /auth/portada        │   sí    │   sí    │  sí   │
 * │ GET  /auth/disponible (validación asíncrona del registro)    │   sí    │   sí    │  sí   │
 * │ GET  /ws/afluencia?wsdl · POST /ws/** (SOAP: credencial      │   sí    │   sí    │  sí   │
 * │      del sistema externo dentro del sobre)                   │         │         │       │
 * │ GET  movilidad, paradas, rutas, unidades, clima, serie       │   401   │   sí    │  sí   │
 * │ /favoritas/mias · /avisos/mios · /eventos · /auth/me         │   401   │   sí    │  sí   │
 * │ Todo lo demás de /api/** (escrituras, afluencia, alertas,    │   401   │   403   │  sí   │
 * │ cargas, abordajes, usuarios, auditoría, reportes…)           │         │         │       │
 * └──────────────────────────────────────────────────────────────┴─────────┴─────────┴───────┘
 *
 * SOLID (S/D): aquí sólo se cablea; emitir y verificar tokens es de JwtService, las credenciales de AuthServiceImpl.
 */
@Configuration
@EnableMethodSecurity
public class SeguridadConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, RespuestaSeguridadJson respuestas, JwtFiltro jwtFiltro) throws Exception {
        http.cors(Customizer.withDefaults())
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .headers(h -> h.frameOptions(f -> f.sameOrigin()))
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .addFilterBefore(jwtFiltro, UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(e -> e.authenticationEntryPoint(respuestas).accessDeniedHandler(respuestas))
                .authorizeHttpRequests(a -> a
                        .dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR).permitAll() // respuestas en curso (SSE) y páginas de error
                        .requestMatchers("/api/v1/auth/login", "/api/v1/auth/registro", "/api/v1/auth/portada", "/api/v1/auth/disponible").permitAll()
                        .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**").permitAll()
                        .requestMatchers("/simulador/**").permitAll() // sólo existe con el simulador de sensores activado
                        .requestMatchers("/ws/**").permitAll() // SOAP: la credencial del sistema externo va en el sobre
                        .requestMatchers("/api/v1/auth/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/movilidad/**", "/api/v1/paradas/**", "/api/v1/rutas/**",
                                "/api/v1/unidades/**", "/api/v1/clima/**", "/api/v1/simulaciones/*/serie")
                            .hasAnyRole("ADMIN", "USUARIO")
                        .requestMatchers("/api/v1/favoritas/mias/**", "/api/v1/favoritas/mias", "/api/v1/avisos/mios/**", "/api/v1/avisos/mios", "/api/v1/eventos")
                            .hasAnyRole("ADMIN", "USUARIO")
                        .requestMatchers("/api/**").hasRole("ADMIN")
                        .anyRequest().permitAll()); // archivos estáticos de la SPA
        return http.build();
    }

    /** BCrypt por defecto (prefijo {bcrypt}); se compara siempre con matches(), nunca con equals(). */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }
}
