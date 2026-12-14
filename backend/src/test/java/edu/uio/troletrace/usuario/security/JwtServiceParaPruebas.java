package edu.uio.troletrace.usuario.security;

import java.time.Clock;
import tools.jackson.databind.json.JsonMapper;

/** Acceso de las pruebas al constructor con reloj de JwtService (para emitir tokens ya vencidos). */
public class JwtServiceParaPruebas extends JwtService {

    public JwtServiceParaPruebas(String secreto, long minutos, JsonMapper json, Clock reloj) {
        super(secreto, minutos, json, reloj);
    }
}
