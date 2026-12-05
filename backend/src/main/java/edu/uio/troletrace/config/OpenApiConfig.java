package edu.uio.troletrace.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Documentación OpenAPI (Swagger UI en /swagger-ui.html).
 * Declara HTTP Basic para que se pueda probar la API desde Swagger con un usuario del CRM.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI ecoTraceOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("TroleTrace CRM — API interna")
                        .version("1.0.0")
                        .description("Gestión de afluencia de personas en las paradas del Trolebús de Quito: CRUD de todas las tablas, "
                                + "movilidad (estado, recomendación de parada y tiempo a El Labrador), simulación, integración REST "
                                + "con APIs externas (Open-Meteo, sensores) y servicio SOAP en /ws/afluencia?wsdl.")
                        .contact(new Contact().name("TroleTrace · Johan Pillajo"))
                        .license(new License().name("Clima: Open-Meteo (CC BY 4.0)")))
                .components(new Components().addSecuritySchemes("basic",
                        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("basic")))
                .addSecurityItem(new SecurityRequirement().addList("basic"));
    }
}
