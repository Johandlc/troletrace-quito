package edu.uio.troletrace;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Punto de entrada de TroleTrace CRM (Spring Boot 4).
 *
 * @ConfigurationPropertiesScan registra los records de configuración (SeguridadProperties, ExternaProperties).
 * La aplicación es un monolito modular "package by feature": cada módulo (parada, ruta, unidad, afluencia…)
 * agrupa su controller, service, repository, model, dto y mapper, igual que el repositorio de referencia.
 */
@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling // latido de los eventos en vivo (EventosService)
public class TroleTraceApplication {

    public static void main(String[] args) {
        SpringApplication.run(TroleTraceApplication.class, args);
    }
}
