package edu.uio.troletrace.carga.service;

import edu.uio.troletrace.carga.dto.CargaDto;
import edu.uio.troletrace.carga.dto.CargaErrorDto;
import edu.uio.troletrace.shared.response.Pagina;
import java.util.List;

public interface CargaService {
    List<CargaDto> listar();
    CargaDto obtener(Long id);
    Pagina<CargaErrorDto> errores(Long id, String codigo, int pagina, int tamano);
    CargaDto actualizar(Long id, CargaDto dto);
    void eliminar(Long id);

    /** Abre la carga que un sistema externo envía por lotes (SOAP enviarLote sin idCarga). */
    CargaDto abrirExterna(long sistemaId, String archivo, int totalFilas, int tamanoLote);

    /** La carga existe, es de ese sistema y sigue abierta; si no, BusinessException. */
    void verificarAbierta(long cargaId, long sistemaId);

    /** Último lote: estado final, mensaje, duración y alertas de las paradas que llegaron a su capacidad. */
    CargaDto cerrar(long cargaId);
}
