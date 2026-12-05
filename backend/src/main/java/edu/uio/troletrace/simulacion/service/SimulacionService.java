package edu.uio.troletrace.simulacion.service;

import edu.uio.troletrace.simulacion.dto.SimulacionDto;
import java.util.List;

/**
 * Contrato de la lógica de negocio de lotes de simulación de afluencia (CRUD completo).
 *
 * Conexión: SimulacionController depende de esta interfaz; SimulacionServiceImpl la implementa.
 * SOLID:
 *  - D: quien la usa depende de la abstracción.
 *  - O: la implementación puede cambiar (caché, otra BD) sin tocar al controlador.
 *  - I: sólo expone las operaciones del módulo.
 */
public interface SimulacionService {

    List<SimulacionDto> listar();

    SimulacionDto obtener(Long id);

    SimulacionDto crear(SimulacionDto dto);

    /** PUT: reemplaza todos los campos enviados (validados). */
    SimulacionDto reemplazar(Long id, SimulacionDto dto);

    /** PATCH: cambia sólo los campos no nulos. */
    SimulacionDto actualizar(Long id, SimulacionDto dto);

    void eliminar(Long id);
}
