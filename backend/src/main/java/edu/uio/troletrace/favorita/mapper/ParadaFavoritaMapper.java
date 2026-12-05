package edu.uio.troletrace.favorita.mapper;

import edu.uio.troletrace.favorita.dto.ParadaFavoritaDto;
import edu.uio.troletrace.favorita.model.ParadaFavorita;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

@Component
public class ParadaFavoritaMapper {

    public ParadaFavoritaDto toDto(ParadaFavorita e) {
        return new ParadaFavoritaDto(e.getId(), e.getUsuarioId(), e.getParadaId(), e.getAlias(),
                Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(ParadaFavoritaDto d, ParadaFavorita e) {
        if (d.usuarioId() != null) e.setUsuarioId(d.usuarioId());
        if (d.paradaId() != null) e.setParadaId(d.paradaId());
        if (d.alias() != null) e.setAlias(d.alias().isBlank() ? null : d.alias().trim());
    }
}
