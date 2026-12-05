package edu.uio.troletrace.integracion.externa.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Crea los RestClient de las APIs externas con timeouts y User-Agent propios.
 * SOLID (S): la configuración HTTP vive aquí; los clientes sólo arman peticiones y leen JSON.
 */
@Configuration
public class RestClientConfig {

    private SimpleClientHttpRequestFactory factory(ExternaProperties p) {
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(p.timeoutMs());
        f.setReadTimeout(p.timeoutMs());
        return f;
    }

    @Bean
    public RestClient openMeteoRestClient(ExternaProperties p) {
        return RestClient.builder().requestFactory(factory(p)).baseUrl(p.openMeteo().baseUrl())
                .defaultHeader("User-Agent", "TroleTrace-CRM/1.0").build();
    }

    @Bean
    public RestClient sensoresRestClient(ExternaProperties p) {
        RestClient.Builder b = RestClient.builder().requestFactory(factory(p)).baseUrl(p.sensores().baseUrl())
                .defaultHeader("User-Agent", "TroleTrace-CRM/1.0");
        if (p.sensores().apiKey() != null && !p.sensores().apiKey().isBlank()) b.defaultHeader("X-API-Key", p.sensores().apiKey());
        return b.build();
    }
}
