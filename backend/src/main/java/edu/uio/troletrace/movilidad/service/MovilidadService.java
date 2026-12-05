package edu.uio.troletrace.movilidad.service;

import edu.uio.troletrace.movilidad.dto.EstadoCorredorDto;
import edu.uio.troletrace.movilidad.dto.MapaCalorDto;
import edu.uio.troletrace.movilidad.dto.RecomendacionDto;
import edu.uio.troletrace.movilidad.dto.ResumenDto;

/**
 * Lógica de negocio del usuario del Trolebús: estado del corredor, recomendación de parada,
 * tiempos hasta El Labrador (u otro destino) y tablero. No tiene tabla propia: lee afluencia, parada,
 * ruta, unidad, alerta y lectura_clima.
 * SOLID (I): separado de los CRUD; (D) el controlador depende de esta interfaz.
 */
public interface MovilidadService {

    /** @param minutoDelDia null = ahora (hora de Quito) · @param destinoId null = El Labrador */
    EstadoCorredorDto estado(Integer minutoDelDia, Long destinoId);

    RecomendacionDto recomendar(Long origenParadaId, Double lat, Double lon, Long destinoId, Integer minutoDelDia, Integer radioMetros);

    MapaCalorDto mapaCalor();

    ResumenDto resumen();
}
