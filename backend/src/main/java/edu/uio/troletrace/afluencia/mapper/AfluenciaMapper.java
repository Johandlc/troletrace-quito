package edu.uio.troletrace.afluencia.mapper;

import edu.uio.troletrace.afluencia.dto.AfluenciaDto;
import edu.uio.troletrace.afluencia.model.Afluencia;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

/**
 * Convierte entre Afluencia (entidad) y AfluenciaDto (JSON).
 * SOLID (S): un único lugar decide qué campos salen por HTTP y cómo se aplican los cambios
 * (aplicar: los campos nulos no se tocan, lo que permite PATCH).
 */
@Component
public class AfluenciaMapper {

    public AfluenciaDto toDto(Afluencia e) {
        return new AfluenciaDto(e.getId(), e.getParadaId(), Tiempo.aMillis(e.getRegistradoEn()), e.getPersonasEspera(), e.getIngresos(), e.getSalidas(), e.getSentido(), e.getFuente(), e.getSimulacionId(), e.getCargaId(), e.getLecturaClimaId(),
                Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(AfluenciaDto d, Afluencia e) {
        if (d.paradaId() != null) e.setParadaId(d.paradaId());
        if (d.registradoEn() != null) e.setRegistradoEn(Tiempo.desdeMillis(d.registradoEn()));
        if (d.personasEspera() != null) e.setPersonasEspera(d.personasEspera());
        if (d.ingresos() != null) e.setIngresos(d.ingresos());
        if (d.salidas() != null) e.setSalidas(d.salidas());
        if (d.sentido() != null) e.setSentido(d.sentido());
        if (d.fuente() != null) e.setFuente(d.fuente());
        if (d.simulacionId() != null) e.setSimulacionId(d.simulacionId());
        if (d.lecturaClimaId() != null) e.setLecturaClimaId(d.lecturaClimaId());
    }
}
