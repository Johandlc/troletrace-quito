package edu.uio.troletrace.parada.mapper;

import edu.uio.troletrace.parada.dto.ParadaDto;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

/**
 * Convierte entre Parada (entidad) y ParadaDto (JSON).
 * SOLID (S): un único lugar decide qué campos salen por HTTP y cómo se aplican los cambios
 * (aplicar: los campos nulos no se tocan, lo que permite PATCH).
 */
@Component
public class ParadaMapper {

    public ParadaDto toDto(Parada e) {
        return new ParadaDto(e.getId(), e.getCodigo(), e.getNombre(), e.getTipo(), e.getOrden(), e.getLatitud(), e.getLongitud(), e.getKmDesdeLabrador(), e.getCapacidad(), e.getSector(), e.getConexiones(), e.getActiva(),
                Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(ParadaDto d, Parada e) {
        if (d.codigo() != null) e.setCodigo(d.codigo());
        if (d.nombre() != null) e.setNombre(d.nombre());
        if (d.tipo() != null) e.setTipo(d.tipo());
        if (d.orden() != null) e.setOrden(d.orden());
        if (d.latitud() != null) e.setLatitud(d.latitud());
        if (d.longitud() != null) e.setLongitud(d.longitud());
        if (d.kmDesdeLabrador() != null) e.setKmDesdeLabrador(d.kmDesdeLabrador());
        if (d.capacidad() != null) e.setCapacidad(d.capacidad());
        if (d.sector() != null) e.setSector(d.sector());
        if (d.conexiones() != null) e.setConexiones(d.conexiones());
        if (d.activa() != null) e.setActiva(d.activa());
    }
}
