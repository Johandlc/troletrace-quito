package edu.uio.troletrace.afluencia.service;

import edu.uio.troletrace.afluencia.dto.LoteAfluencia;
import java.util.List;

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

    /**
     * Carga masiva: valida cada fila con las MISMAS reglas que crear() (ReglasAfluencia) y guarda las válidas con
     * JDBC batch dentro de UNA transacción por lote. Las repetidas no detienen la carga (UNIQUE + ON CONFLICT DO NOTHING).
     * Lo usa el endpoint SOAP del sistema externo.
     */
    LoteAfluencia.Resultado guardarLote(long cargaId, List<LoteAfluencia.Fila> filas, String fuente);
}
