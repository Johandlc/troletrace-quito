package edu.uio.troletrace.parada.service;

import edu.uio.troletrace.parada.dto.ParadaDto;
import java.util.List;

/**
 * Contrato de la lógica de negocio de paradas y estaciones del corredor Trolebús (CRUD completo).
 *
 * Conexión: ParadaController depende de esta interfaz; ParadaServiceImpl la implementa.
 * SOLID:
 *  - D: quien la usa depende de la abstracción.
 *  - O: la implementación puede cambiar (caché, otra BD) sin tocar al controlador.
 *  - I: sólo expone las operaciones del módulo.
 */
public interface ParadaService {

    List<ParadaDto> listar();

    ParadaDto obtener(Long id);

    ParadaDto crear(ParadaDto dto);

    /** PUT: reemplaza todos los campos enviados (validados). */
    ParadaDto reemplazar(Long id, ParadaDto dto);

    /** PATCH: cambia sólo los campos no nulos. */
    ParadaDto actualizar(Long id, ParadaDto dto);

    void eliminar(Long id);
}
