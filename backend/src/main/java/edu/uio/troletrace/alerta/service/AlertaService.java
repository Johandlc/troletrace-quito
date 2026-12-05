package edu.uio.troletrace.alerta.service;

import edu.uio.troletrace.alerta.dto.AlertaDto;
import java.util.List;

/**
 * Contrato de la lógica de negocio de alertas de congestión por parada (CRUD completo).
 *
 * Conexión: AlertaController depende de esta interfaz; AlertaServiceImpl la implementa.
 * SOLID:
 *  - D: quien la usa depende de la abstracción.
 *  - O: la implementación puede cambiar (caché, otra BD) sin tocar al controlador.
 *  - I: sólo expone las operaciones del módulo.
 */
public interface AlertaService {

    List<AlertaDto> listar();

    AlertaDto obtener(Long id);

    AlertaDto crear(AlertaDto dto);

    /** PUT: reemplaza todos los campos enviados (validados). */
    AlertaDto reemplazar(Long id, AlertaDto dto);

    /** PATCH: cambia sólo los campos no nulos. */
    AlertaDto actualizar(Long id, AlertaDto dto);

    void eliminar(Long id);
}
