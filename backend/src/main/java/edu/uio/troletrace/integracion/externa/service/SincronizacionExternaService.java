package edu.uio.troletrace.integracion.externa.service;

import edu.uio.troletrace.clima.dto.LecturaClimaDto;
import edu.uio.troletrace.integracion.externa.dto.ResultadoSincronizacionDto;

/**
 * Trae datos de las APIs externas (REST) y los guarda en PostgreSQL.
 * Conexión: IntegracionExternaController y DatosDemoSeeder dependen de esta interfaz.
 */
public interface SincronizacionExternaService {

    /** Open-Meteo → tabla lectura_clima. */
    LecturaClimaDto sincronizarClima();

    /** API de sensores → tabla afluencia (fuente API_EXTERNA), con validación registro a registro. */
    ResultadoSincronizacionDto sincronizarSensores();
}
