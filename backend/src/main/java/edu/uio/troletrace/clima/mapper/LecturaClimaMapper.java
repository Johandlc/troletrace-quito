package edu.uio.troletrace.clima.mapper;

import edu.uio.troletrace.clima.dto.LecturaClimaDto;
import edu.uio.troletrace.clima.model.LecturaClima;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

/**
 * Convierte entre LecturaClima (entidad) y LecturaClimaDto (JSON).
 * SOLID (S): un único lugar decide qué campos salen por HTTP y cómo se aplican los cambios
 * (aplicar: los campos nulos no se tocan, lo que permite PATCH).
 */
@Component
public class LecturaClimaMapper {

    public LecturaClimaDto toDto(LecturaClima e) {
        return new LecturaClimaDto(e.getId(), Tiempo.aMillis(e.getRegistradoEn()), e.getTemperatura(), e.getPrecipitacion(), e.getProbabilidadLluvia(), e.getCodigoTiempo(), e.getDescripcion(), e.getFuente(),
                Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(LecturaClimaDto d, LecturaClima e) {
        if (d.registradoEn() != null) e.setRegistradoEn(Tiempo.desdeMillis(d.registradoEn()));
        if (d.temperatura() != null) e.setTemperatura(d.temperatura());
        if (d.precipitacion() != null) e.setPrecipitacion(d.precipitacion());
        if (d.probabilidadLluvia() != null) e.setProbabilidadLluvia(d.probabilidadLluvia());
        if (d.codigoTiempo() != null) e.setCodigoTiempo(d.codigoTiempo());
        if (d.descripcion() != null) e.setDescripcion(d.descripcion());
        if (d.fuente() != null) e.setFuente(d.fuente());
    }
}
