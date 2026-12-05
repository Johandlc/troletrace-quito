package edu.uio.troletrace.simulacion.service;

import edu.uio.troletrace.simulacion.dto.EjecutarSimulacionRequest;
import edu.uio.troletrace.simulacion.dto.PuntoSerieDto;
import edu.uio.troletrace.simulacion.dto.ResultadoSimulacionDto;
import java.util.List;

/**
 * Motor de simulación de afluencia (separado del CRUD de la tabla simulacion: SOLID S e I).
 * Conexión: SimulacionEjecucionController y DatosDemoSeeder dependen de esta interfaz.
 */
public interface MotorSimulacionService {

    /** Genera N registros de afluencia (por defecto 10 000), los guarda en PostgreSQL y crea alertas de los picos. */
    ResultadoSimulacionDto ejecutar(EjecutarSimulacionRequest request);

    /** Serie agregada (cada {@code pasoMin} minutos) para reproducir la simulación en la UI. */
    List<PuntoSerieDto> serie(Long simulacionId, int pasoMin);
}
