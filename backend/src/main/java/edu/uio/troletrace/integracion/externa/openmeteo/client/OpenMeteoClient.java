package edu.uio.troletrace.integracion.externa.openmeteo.client;

import edu.uio.troletrace.integracion.externa.config.ExternaProperties;
import edu.uio.troletrace.integracion.externa.openmeteo.dto.ClimaActual;
import edu.uio.troletrace.shared.exception.IntegracionExternaException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

/**
 * Cliente REST de la Forecast API de Open-Meteo (https://open-meteo.com, sin API key, CC BY 4.0).
 * Pide el clima "current" del centro de Quito y la probabilidad de lluvia de la hora actual.
 */
@Component
public class OpenMeteoClient {

    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");

    private final RestClient http;
    private final ExternaProperties props;

    public OpenMeteoClient(@Qualifier("openMeteoRestClient") RestClient http, ExternaProperties props) {
        this.http = http;
        this.props = props;
    }

    public ClimaActual actual() {
        String uri = "?latitude=" + props.openMeteo().latitud() + "&longitude=" + props.openMeteo().longitud()
                + "&current=temperature_2m,precipitation,weather_code&hourly=precipitation_probability"
                + "&forecast_days=1&timezone=America/Guayaquil";
        JsonNode body;
        try {
            body = http.get().uri(uri).retrieve().body(JsonNode.class);
        } catch (RestClientException e) {
            throw new IntegracionExternaException("No se pudo consultar Open-Meteo: " + e.getMessage(), e);
        }
        if (body == null || !body.has("current")) throw new IntegracionExternaException("Open-Meteo devolvió una respuesta vacía");
        JsonNode c = body.path("current");
        String hora = c.path("time").asString();
        Integer prob = null;
        JsonNode tiempos = body.path("hourly").path("time");
        JsonNode probs = body.path("hourly").path("precipitation_probability");
        for (int i = 0; i < tiempos.size(); i++) {
            if (hora.length() >= 13 && tiempos.get(i).asString().startsWith(hora.substring(0, 13)) && probs.get(i) != null && probs.get(i).isNumber()) {
                prob = probs.get(i).asInt();
            }
        }
        Integer codigo = c.path("weather_code").isNumber() ? c.path("weather_code").asInt() : null;
        return new ClimaActual(LocalDateTime.parse(hora).atZone(QUITO).toInstant(),
                c.path("temperature_2m").isNumber() ? c.path("temperature_2m").asDouble() : null,
                c.path("precipitation").isNumber() ? c.path("precipitation").asDouble() : null,
                prob, codigo, describir(codigo));
    }

    /** Descripción en español del código WMO. */
    public static String describir(Integer w) {
        if (w == null) return "Sin dato";
        if (w == 0) return "Despejado";
        if (w <= 3) return "Parcialmente nublado";
        if (w <= 48) return "Neblina";
        if (w <= 57) return "Llovizna";
        if (w <= 67) return "Lluvia";
        if (w <= 77) return "Granizo / nieve";
        if (w <= 82) return "Chubascos";
        return "Tormenta eléctrica";
    }
}
