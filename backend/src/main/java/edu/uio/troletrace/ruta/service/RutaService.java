package edu.uio.troletrace.ruta.service;

import edu.uio.troletrace.ruta.dto.RutaDto;
import java.util.List;

/**
 * Contrato de la lógica de negocio de circuitos del Trolebús (C1, C2, C4, C6…) (CRUD completo).
 *
 * Conexión: RutaController depende de esta interfaz; RutaServiceImpl la implementa.
 * SOLID:
 *  - D: quien la usa depende de la abstracción.
 *  - O: la implementación puede cambiar (caché, otra BD) sin tocar al controlador.
 *  - I: sólo expone las operaciones del módulo.
 */
public interface RutaService {

    List<RutaDto> listar();

    RutaDto obtener(Long id);

    RutaDto crear(RutaDto dto);

    /** PUT: reemplaza todos los campos enviados (validados). */
    RutaDto reemplazar(Long id, RutaDto dto);

    /** PATCH: cambia sólo los campos no nulos. */
    RutaDto actualizar(Long id, RutaDto dto);

    void eliminar(Long id);
}
