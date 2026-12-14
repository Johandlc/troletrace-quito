package edu.uio.troletrace.ruta.mapper;

import edu.uio.troletrace.ruta.dto.RutaDto;
import edu.uio.troletrace.ruta.model.Ruta;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

/**
 * Convierte entre Ruta (entidad) y RutaDto (JSON).
 * SOLID (S): un único lugar decide qué campos salen por HTTP y cómo se aplican los cambios
 * (aplicar: los campos nulos no se tocan, lo que permite PATCH).
 */
@Component
public class RutaMapper {

    public RutaDto toDto(Ruta e) {
        return new RutaDto(e.getId(), e.getCodigo(), e.getNombre(), e.getDescripcion(), e.getParadaOrigenId(), e.getParadaDestinoId(), e.getColor(), e.getFrecuenciaMin(), e.getHoraInicio(), e.getHoraFin(), e.getVelocidadKmh(), e.getActiva(), e.getTarifa(),
                Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(RutaDto d, Ruta e) {
        if (d.codigo() != null) e.setCodigo(d.codigo());
        if (d.nombre() != null) e.setNombre(d.nombre());
        if (d.descripcion() != null) e.setDescripcion(d.descripcion());
        if (d.paradaOrigenId() != null) e.setParadaOrigenId(d.paradaOrigenId());
        if (d.paradaDestinoId() != null) e.setParadaDestinoId(d.paradaDestinoId());
        if (d.color() != null) e.setColor(d.color());
        if (d.frecuenciaMin() != null) e.setFrecuenciaMin(d.frecuenciaMin());
        if (d.horaInicio() != null) e.setHoraInicio(d.horaInicio());
        if (d.horaFin() != null) e.setHoraFin(d.horaFin());
        if (d.velocidadKmh() != null) e.setVelocidadKmh(d.velocidadKmh());
        if (d.activa() != null) e.setActiva(d.activa());
        if (d.tarifa() != null) e.setTarifa(d.tarifa());
    }
}
