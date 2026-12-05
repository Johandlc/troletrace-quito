package edu.uio.troletrace.unidad.mapper;

import edu.uio.troletrace.unidad.dto.UnidadDto;
import edu.uio.troletrace.unidad.model.Unidad;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

/**
 * Convierte entre Unidad (entidad) y UnidadDto (JSON).
 * SOLID (S): un único lugar decide qué campos salen por HTTP y cómo se aplican los cambios
 * (aplicar: los campos nulos no se tocan, lo que permite PATCH).
 */
@Component
public class UnidadMapper {

    public UnidadDto toDto(Unidad e) {
        return new UnidadDto(e.getId(), e.getCodigo(), e.getModelo(), e.getCapacidad(), e.getEstado(), e.getRutaId(), e.getParadaActualId(), e.getOcupacion(), e.getAnio(),
                Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(UnidadDto d, Unidad e) {
        if (d.codigo() != null) e.setCodigo(d.codigo());
        if (d.modelo() != null) e.setModelo(d.modelo());
        if (d.capacidad() != null) e.setCapacidad(d.capacidad());
        if (d.estado() != null) e.setEstado(d.estado());
        if (d.rutaId() != null) e.setRutaId(d.rutaId());
        if (d.paradaActualId() != null) e.setParadaActualId(d.paradaActualId());
        if (d.ocupacion() != null) e.setOcupacion(d.ocupacion());
        if (d.anio() != null) e.setAnio(d.anio());
    }
}
