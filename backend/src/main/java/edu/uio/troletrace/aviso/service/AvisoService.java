package edu.uio.troletrace.aviso.service;

import edu.uio.troletrace.aviso.dto.AvisoDto;
import java.util.List;

public interface AvisoService {
    List<AvisoDto> mios(Long usuarioId);
    AvisoDto crearMio(Long usuarioId, AvisoDto dto);
    AvisoDto actualizarMio(Long usuarioId, Long id, AvisoDto dto);
    void eliminarMio(Long usuarioId, Long id);
    /** Marca que el aviso ya se mostró (para no repetirlo en 30 min). */
    AvisoDto marcarEnviado(Long usuarioId, Long id);
    // CRUD completo (ADMIN)
    List<AvisoDto> listar();
    AvisoDto obtener(Long id);
    AvisoDto crear(AvisoDto dto);
    AvisoDto actualizar(Long id, AvisoDto dto);
    void eliminar(Long id);
}
