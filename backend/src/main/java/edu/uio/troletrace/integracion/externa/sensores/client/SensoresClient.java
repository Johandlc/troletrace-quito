package edu.uio.troletrace.integracion.externa.sensores.client;

import edu.uio.troletrace.integracion.externa.sensores.dto.RespuestaSensoresDto;
import edu.uio.troletrace.shared.exception.IntegracionExternaException;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Cliente REST de la API externa de sensores de conteo de personas (GET {base}/conteos?linea=trolebus).
 * Sólo traduce HTTP ↔ DTO; la validación y el guardado los hace SincronizacionExternaServiceImpl.
 */
@Component
public class SensoresClient {

    private final RestClient http;

    public SensoresClient(@Qualifier("sensoresRestClient") RestClient http) {
        this.http = http;
    }

    public RespuestaSensoresDto conteos() {
        try {
            RespuestaSensoresDto r = http.get().uri("/conteos?linea=trolebus").retrieve().body(RespuestaSensoresDto.class);
            if (r == null || r.readings() == null) throw new IntegracionExternaException("La API de sensores devolvió una respuesta vacía");
            return r;
        } catch (RestClientException e) {
            throw new IntegracionExternaException("No se pudo consultar la API de sensores: " + e.getMessage(), e);
        }
    }
}
