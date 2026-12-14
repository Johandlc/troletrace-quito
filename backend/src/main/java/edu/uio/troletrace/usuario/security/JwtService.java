package edu.uio.troletrace.usuario.security;

import edu.uio.troletrace.usuario.model.Rol;
import edu.uio.troletrace.usuario.model.UsuarioAutenticado;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Emite y verifica los JWT de la API (HS256, RFC 7519), sin librerías extra para que se vea cómo funciona.
 *
 * Un JWT tiene 3 partes separadas por puntos, cada una en Base64URL:
 *   1. cabecera  {"alg":"HS256","typ":"JWT"}
 *   2. carga     {"sub":"admin","uid":1,"rol":"ADMIN","nombre":"…","iat":…,"exp":…}
 *   3. firma     HMAC-SHA256(cabecera + "." + carga, clave secreta)
 * Si alguien cambia la carga (por ejemplo el rol), la firma ya no coincide y el token se rechaza (401).
 *
 * La clave sale de la variable de entorno TROLETRACE_JWT_SECRET (nunca del código ni de Git).
 * Si no está definida (desarrollo), se genera una al azar al arrancar: los tokens dejan de valer al reiniciar.
 */
@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder D64 = Base64.getUrlDecoder();
    private static final String CABECERA = B64.encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));

    /** Por qué se rechazó un token (se informa en el 401). */
    public static class TokenInvalidoException extends RuntimeException {
        public TokenInvalidoException(String mensaje) {
            super(mensaje);
        }
    }

    private final byte[] clave;
    private final long minutos;
    private final JsonMapper json;
    private final Clock reloj;

    @Autowired
    public JwtService(@Value("${troletrace.jwt.secreto:}") String secreto, @Value("${troletrace.jwt.minutos:480}") long minutos,
                      JsonMapper json) {
        this(secreto, minutos, json, Clock.systemUTC());
    }

    JwtService(String secreto, long minutos, JsonMapper json, Clock reloj) {
        if (secreto == null || secreto.isBlank()) {
            byte[] azar = new byte[32];
            new SecureRandom().nextBytes(azar);
            this.clave = azar;
            log.warn("TROLETRACE_JWT_SECRET no está definida: se usa una clave temporal (los tokens no sobreviven a un reinicio)");
        } else {
            if (secreto.length() < 32) throw new IllegalStateException("TROLETRACE_JWT_SECRET debe tener al menos 32 caracteres");
            this.clave = secreto.getBytes(StandardCharsets.UTF_8);
        }
        this.minutos = minutos;
        this.json = json;
        this.reloj = reloj;
    }

    public long minutosDeVida() {
        return minutos;
    }

    /** Crea el token del usuario recién autenticado. */
    public String emitir(UsuarioAutenticado u) {
        long ahora = reloj.instant().getEpochSecond();
        Map<String, Object> carga = new LinkedHashMap<>();
        carga.put("sub", u.username());
        carga.put("uid", u.id());
        carga.put("rol", u.rol().name());
        carga.put("nombre", u.nombreCompleto());
        carga.put("iat", ahora);
        carga.put("exp", ahora + minutos * 60);
        String cuerpo = CABECERA + "." + B64.encodeToString(json.writeValueAsBytes(carga));
        return cuerpo + "." + B64.encodeToString(firmar(cuerpo));
    }

    /** Instante en que vence un token recién emitido. */
    public Instant vencimiento() {
        return reloj.instant().plusSeconds(minutos * 60);
    }

    /** Verifica firma y vencimiento; devuelve quién es. Lanza TokenInvalidoException si algo no cuadra. */
    public UsuarioAutenticado verificar(String token) {
        String[] partes = token == null ? new String[0] : token.split("\\.");
        if (partes.length != 3) throw new TokenInvalidoException("El token no tiene las 3 partes de un JWT");
        if (!CABECERA.equals(partes[0])) throw new TokenInvalidoException("Algoritmo de firma no admitido");
        byte[] esperada = firmar(partes[0] + "." + partes[1]);
        byte[] recibida;
        try {
            recibida = D64.decode(partes[2]);
        } catch (IllegalArgumentException e) {
            throw new TokenInvalidoException("Firma mal codificada");
        }
        // comparación en tiempo constante: no revela cuántos bytes coinciden
        if (!MessageDigest.isEqual(esperada, recibida)) throw new TokenInvalidoException("La firma no coincide: el token fue alterado");
        JsonNode c;
        try {
            c = json.readTree(D64.decode(partes[1]));
        } catch (RuntimeException e) {
            throw new TokenInvalidoException("Carga del token ilegible");
        }
        if (!c.hasNonNull("exp") || c.get("exp").asLong() <= reloj.instant().getEpochSecond())
            throw new TokenInvalidoException("El token venció: vuelve a iniciar sesión");
        try {
            return new UsuarioAutenticado(c.get("uid").asLong(), c.get("sub").asString(), (c.hasNonNull("nombre") ? c.get("nombre").asString() : ""),
                    Rol.valueOf(c.get("rol").asString()));
        } catch (RuntimeException e) {
            throw new TokenInvalidoException("El token no trae usuario o rol válidos");
        }
    }

    private byte[] firmar(String datos) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(clave, "HmacSHA256"));
            return mac.doFinal(datos.getBytes(StandardCharsets.US_ASCII));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 no disponible", e);
        }
    }
}
