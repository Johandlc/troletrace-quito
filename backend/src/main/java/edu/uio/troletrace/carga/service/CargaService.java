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
}
