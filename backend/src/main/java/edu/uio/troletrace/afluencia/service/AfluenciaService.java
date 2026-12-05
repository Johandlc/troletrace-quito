package edu.uio.troletrace.afluencia.service;

import edu.uio.troletrace.afluencia.dto.AfluenciaDto;
import edu.uio.troletrace.shared.response.Pagina;

/**
 * Contrato de la lógica de negocio de registros de afluencia (personas esperando en cada parada) (CRUD completo).
 *
 * Conexión: AfluenciaController depende de esta interfaz; AfluenciaServiceImpl la implementa.
 * SOLID:
 *  - D: quien la usa depende de la abstracción.
 *  - O: la implementación puede cambiar (caché, otra BD) sin tocar al controlador.
 *  - I: sólo expone las operaciones del módulo.
 */
public interface AfluenciaService {

    Pagina<AfluenciaDto> listar(Long paradaId, String fuente, int pagina, int tamano);

    AfluenciaDto obtener(Long id);

    AfluenciaDto crear(AfluenciaDto dto);

    /** PUT: reemplaza todos los campos enviados (validados). */
    AfluenciaDto reemplazar(Long id, AfluenciaDto dto);

    /** PATCH: cambia sólo los campos no nulos. */
    AfluenciaDto actualizar(Long id, AfluenciaDto dto);

    void eliminar(Long id);
}
