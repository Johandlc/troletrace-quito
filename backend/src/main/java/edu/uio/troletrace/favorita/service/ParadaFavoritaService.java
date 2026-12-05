package edu.uio.troletrace.favorita.service;

import edu.uio.troletrace.favorita.dto.ParadaFavoritaDto;
import java.util.List;

public interface ParadaFavoritaService {
    // --- del usuario de la sesión
    List<ParadaFavoritaDto> mias(Long usuarioId);
    ParadaFavoritaDto agregar(Long usuarioId, ParadaFavoritaDto dto);
    void quitarParada(Long usuarioId, Long paradaId);
    // --- CRUD completo (ADMIN)
    List<ParadaFavoritaDto> listar();
    ParadaFavoritaDto obtener(Long id);
    ParadaFavoritaDto crear(ParadaFavoritaDto dto);
    ParadaFavoritaDto actualizar(Long id, ParadaFavoritaDto dto);
    void eliminar(Long id);
}
