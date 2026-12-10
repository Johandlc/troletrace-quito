package edu.uio.troletrace.alerta.mapper;

import edu.uio.troletrace.alerta.dto.AlertaDto;
import edu.uio.troletrace.alerta.model.Alerta;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

/**
 * Convierte entre Alerta (entidad) y AlertaDto (JSON).
 * SOLID (S): un único lugar decide qué campos salen por HTTP y cómo se aplican los cambios
 * (aplicar: los campos nulos no se tocan, lo que permite PATCH).
 */
@Component
public class AlertaMapper {

    public AlertaDto toDto(Alerta e) {
        return new AlertaDto(e.getId(), e.getParadaId(), e.getNivel(), e.getMensaje(), e.getOcupacionPct(), e.getAtendida(), Tiempo.aMillis(e.getAtendidaEn()),
                e.getAfluenciaId(), e.getCargaId(),
                Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(AlertaDto d, Alerta e) {
        if (d.paradaId() != null) e.setParadaId(d.paradaId());
        if (d.nivel() != null) e.setNivel(d.nivel());
        if (d.mensaje() != null) e.setMensaje(d.mensaje());
        if (d.ocupacionPct() != null) e.setOcupacionPct(d.ocupacionPct());
        if (d.atendida() != null) e.setAtendida(d.atendida());
        if (d.atendidaEn() != null) e.setAtendidaEn(Tiempo.desdeMillis(d.atendidaEn()));
    }
}
