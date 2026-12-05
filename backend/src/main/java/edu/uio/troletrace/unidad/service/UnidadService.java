package edu.uio.troletrace.unidad.service;

import edu.uio.troletrace.unidad.dto.UnidadDto;
import java.util.List;

/**
 * Contrato de la lógica de negocio de unidades (trolebuses eléctricos) de la flota (CRUD completo).
 *
 * Conexión: UnidadController depende de esta interfaz; UnidadServiceImpl la implementa.
 * SOLID:
 *  - D: quien la usa depende de la abstracción.
 *  - O: la implementación puede cambiar (caché, otra BD) sin tocar al controlador.
 *  - I: sólo expone las operaciones del módulo.
 */
public interface UnidadService {

    List<UnidadDto> listar();

    UnidadDto obtener(Long id);

    UnidadDto crear(UnidadDto dto);

    /** PUT: reemplaza todos los campos enviados (validados). */
    UnidadDto reemplazar(Long id, UnidadDto dto);

    /** PATCH: cambia sólo los campos no nulos. */
    UnidadDto actualizar(Long id, UnidadDto dto);

    void eliminar(Long id);
}
