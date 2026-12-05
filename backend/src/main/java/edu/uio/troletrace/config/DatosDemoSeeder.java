package edu.uio.troletrace.config;

import edu.uio.troletrace.integracion.externa.service.SincronizacionExternaService;
import edu.uio.troletrace.simulacion.dto.EjecutarSimulacionRequest;
import edu.uio.troletrace.simulacion.dto.ResultadoSimulacionDto;
import edu.uio.troletrace.simulacion.service.MotorSimulacionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Datos de arranque (sólo con troletrace.demo.seed=true, perfil dev):
 *  1. Si la tabla afluencia está vacía, ejecuta la simulación de 10 000 registros para el día de hoy.
 *  2. Intenta traer el clima actual de Quito desde Open-Meteo (si no hay Internet, sólo deja un aviso).
 * Las paradas, rutas y unidades vienen de la migración Flyway V2.
 */
@Component
@Order(10)
@ConditionalOnProperty(name = "troletrace.demo.seed", havingValue = "true")
public class DatosDemoSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DatosDemoSeeder.class);

    private final JdbcTemplate jdbc;
    private final MotorSimulacionService motor;
    private final SincronizacionExternaService externa;

    public DatosDemoSeeder(JdbcTemplate jdbc, MotorSimulacionService motor, SincronizacionExternaService externa) {
        this.jdbc = jdbc;
        this.motor = motor;
        this.externa = externa;
    }

    @Override
    public void run(ApplicationArguments args) {
        Long registros = jdbc.queryForObject("SELECT COUNT(*) FROM afluencia", Long.class);
        if (registros == null || registros == 0) {
            ResultadoSimulacionDto r = motor.ejecutar(new EjecutarSimulacionRequest(null, 10_000, null, null, null, true));
            log.info("Simulación inicial: {} registros de afluencia, {} alertas", r.simulacion().registrosGenerados(), r.alertasGeneradas());
        }
        try {
            externa.sincronizarClima();
        } catch (RuntimeException e) {
            log.warn("No se pudo traer el clima de Open-Meteo al arrancar: {}", e.getMessage());
        }
    }
}
