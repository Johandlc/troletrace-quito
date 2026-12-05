package edu.uio.troletrace.aviso.mapper;

import edu.uio.troletrace.aviso.dto.AvisoDto;
import edu.uio.troletrace.aviso.model.Aviso;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

@Component
public class AvisoMapper {

    public AvisoDto toDto(Aviso e) {
        return new AvisoDto(e.getId(), e.getUsuarioId(), e.getParadaId(), e.getUmbralPct(), e.getHoraDesde(), e.getHoraHasta(),
                e.getActivo(), Tiempo.aMillis(e.getUltimoEnvio()), Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(AvisoDto d, Aviso e) {
        if (d.usuarioId() != null) e.setUsuarioId(d.usuarioId());
        if (d.paradaId() != null) e.setParadaId(d.paradaId());
        if (d.umbralPct() != null) e.setUmbralPct(d.umbralPct());
        if (d.horaDesde() != null) e.setHoraDesde(d.horaDesde().isBlank() ? null : d.horaDesde());
        if (d.horaHasta() != null) e.setHoraHasta(d.horaHasta().isBlank() ? null : d.horaHasta());
        if (d.activo() != null) e.setActivo(d.activo());
        if (d.ultimoEnvio() != null) e.setUltimoEnvio(Tiempo.desdeMillis(d.ultimoEnvio()));
    }
}
