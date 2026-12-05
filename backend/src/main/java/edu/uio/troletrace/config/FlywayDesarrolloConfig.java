package edu.uio.troletrace.config;

import org.flywaydb.core.api.output.ValidateResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * Sólo en desarrollo: si las migraciones del proyecto cambiaron (por ejemplo, al actualizar las paradas
 * en V2) y ya no coinciden con lo aplicado en tu PostgreSQL local, la base se recrea desde cero en vez
 * de detener el arranque. Los datos demo y la simulación de 10 000 registros se vuelven a cargar solos.
 * En producción esta clase no se activa: allí un cambio así se resuelve con una migración nueva.
 */
@Configuration
@Profile("dev")
public class FlywayDesarrolloConfig {

    private static final Logger log = LoggerFactory.getLogger(FlywayDesarrolloConfig.class);

    @Bean
    public FlywayMigrationStrategy migrarRecreandoSiCambio() {
        return flyway -> {
            ValidateResult resultado = flyway.validateWithResult();
            if (!resultado.validationSuccessful && flyway.info().applied().length > 0) {
                log.warn("Las migraciones cambiaron respecto a la base local ({}). Se recrea el esquema de desarrollo.",
                        resultado.getAllErrorMessages());
                flyway.clean();
            }
            flyway.migrate();
        };
    }
}
