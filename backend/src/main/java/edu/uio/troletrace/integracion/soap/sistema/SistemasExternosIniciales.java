package edu.uio.troletrace.integracion.soap.sistema;

import java.security.SecureRandom;
import java.util.Base64;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Registra el sistema externo (contadores de pasajeros) la primera vez que arranca la aplicación.
 * Código y clave salen de variables de entorno: TROLETRACE_SOAP_SISTEMA y TROLETRACE_SOAP_CLAVE.
 * Si la clave no está definida se genera una al azar y se muestra una sola vez en el log.
 */
@Component
@Order(1)
public class SistemasExternosIniciales implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SistemasExternosIniciales.class);

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final String codigo;
    private final String clave;

    public SistemasExternosIniciales(JdbcTemplate jdbc, PasswordEncoder encoder,
                                     @Value("${troletrace.soap.sistema:EPMTPQ-CONTADORES}") String codigo,
                                     @Value("${troletrace.soap.clave:}") String clave) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.codigo = codigo.trim().toUpperCase();
        this.clave = clave;
    }

    @Override
    public void run(ApplicationArguments args) {
        Integer existe = jdbc.queryForObject("SELECT count(*) FROM sistema_externo WHERE codigo = ?", Integer.class, codigo);
        if (existe != null && existe > 0) return;
        String c = clave;
        if (c == null || c.isBlank()) {
            byte[] b = new byte[12];
            new SecureRandom().nextBytes(b);
            c = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
            log.warn("Sistema externo '{}' creado con clave generada: {}  (defínela con TROLETRACE_SOAP_CLAVE)", codigo, c);
        }
        jdbc.update("INSERT INTO sistema_externo (codigo, nombre, clave_hash) VALUES (?, ?, ?)",
                codigo, "Contadores de pasajeros · Empresa de Pasajeros de Quito", encoder.encode(c));
        log.info("Sistema externo SOAP registrado: {}", codigo);
    }
}
