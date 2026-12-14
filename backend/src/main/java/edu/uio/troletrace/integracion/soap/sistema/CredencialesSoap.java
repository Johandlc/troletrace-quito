package edu.uio.troletrace.integracion.soap.sistema;

import edu.uio.troletrace.integracion.soap.afluencia.exception.SoapFaultException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Credencial del sistema externo que llega en la cabecera del sobre SOAP (&lt;t:Credencial&gt;&lt;sistema/&gt;&lt;clave/&gt;).
 * La clave se compara con BCrypt (matches) contra sistema_externo.clave_hash.
 *
 * BCrypt es lento a propósito (~80 ms). Para que una carga de 10 000 llamadas no pague ese costo en cada lote,
 * tras una verificación correcta se recuerda un SHA-256 de la clave durante 10 minutos: si la clave cambia, el
 * resumen ya no coincide y se vuelve a verificar con BCrypt.
 */
@Component
public class CredencialesSoap {

    public record Sistema(long id, String codigo, String nombre) {
    }

    private record Recordado(Sistema sistema, String resumen, Instant hasta) {
    }

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final Map<String, Recordado> recordados = new ConcurrentHashMap<>();

    public CredencialesSoap(JdbcTemplate jdbc, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.encoder = encoder;
    }

    /** Devuelve el sistema si la credencial es válida; si falta o no coincide, SOAP Fault (soap:Client). */
    public Sistema verificar(String codigo, String clave) {
        if (codigo == null || codigo.isBlank() || clave == null || clave.isBlank())
            throw new SoapFaultException("CREDENCIAL_FALTANTE", "Falta la credencial del sistema externo en la cabecera del sobre (Credencial: sistema y clave)", true);
        String c = codigo.trim().toUpperCase();
        String resumen = sha256(clave);
        Recordado r = recordados.get(c);
        if (r != null && r.hasta().isAfter(Instant.now()) && MessageDigest.isEqual(r.resumen().getBytes(), resumen.getBytes())) return r.sistema();

        var filas = jdbc.query("SELECT id, codigo, nombre, clave_hash, activo FROM sistema_externo WHERE codigo = ?",
                (rs, i) -> new Object[]{new Sistema(rs.getLong(1), rs.getString(2), rs.getString(3)), rs.getString(4), rs.getBoolean(5)}, c);
        if (filas.isEmpty() || !encoder.matches(clave, (String) filas.get(0)[1]))
            throw new SoapFaultException("CREDENCIAL_INVALIDA", "La credencial del sistema externo no es válida", true);
        if (!(Boolean) filas.get(0)[2]) throw new SoapFaultException("SISTEMA_INACTIVO", "El sistema " + c + " está desactivado", true);
        Sistema s = (Sistema) filas.get(0)[0];
        recordados.put(c, new Recordado(s, resumen, Instant.now().plusSeconds(600)));
        return s;
    }

    private static String sha256(String s) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : h) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
