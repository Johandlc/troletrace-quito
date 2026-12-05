package edu.uio.troletrace.clima.service;

import edu.uio.troletrace.clima.dto.LecturaClimaDto;
import java.util.List;

/**
 * Contrato de la lógica de negocio de lecturas de clima de Quito traídas de la API externa Open-Meteo (CRUD completo).
 *
 * Conexión: LecturaClimaController depende de esta interfaz; LecturaClimaServiceImpl la implementa.
 * SOLID:
 *  - D: quien la usa depende de la abstracción.
 *  - O: la implementación puede cambiar (caché, otra BD) sin tocar al controlador.
 *  - I: sólo expone las operaciones del módulo.
 */
public interface LecturaClimaService {

    List<LecturaClimaDto> listar();

    LecturaClimaDto obtener(Long id);

    LecturaClimaDto crear(LecturaClimaDto dto);

    /** PUT: reemplaza todos los campos enviados (validados). */
    LecturaClimaDto reemplazar(Long id, LecturaClimaDto dto);

    /** PATCH: cambia sólo los campos no nulos. */
    LecturaClimaDto actualizar(Long id, LecturaClimaDto dto);

    void eliminar(Long id);
}
