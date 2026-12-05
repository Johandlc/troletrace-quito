package edu.uio.troletrace.integracion.externa.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Propiedades troletrace.externa.* (application.properties):
 *  - open-meteo: API real del clima (sin API key) y coordenadas del centro de Quito.
 *  - sensores: API REST de conteo de personas en paradas. En dev apunta al simulador incluido
 *    (/simulador/sensores/v1); en producción, a la URL del proveedor real (SENSORES_API_URL).
 */
@ConfigurationProperties("troletrace.externa")
public record ExternaProperties(OpenMeteo openMeteo, Sensores sensores, int timeoutMs) {

    public record OpenMeteo(String baseUrl, double latitud, double longitud) {
    }

    public record Sensores(String baseUrl, String apiKey, boolean simulador) {
    }
}
