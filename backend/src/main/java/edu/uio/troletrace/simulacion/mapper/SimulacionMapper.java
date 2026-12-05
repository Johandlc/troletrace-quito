package edu.uio.troletrace.simulacion.mapper;

import edu.uio.troletrace.simulacion.dto.SimulacionDto;
import edu.uio.troletrace.simulacion.model.Simulacion;
import edu.uio.troletrace.shared.util.Tiempo;
import org.springframework.stereotype.Component;

/**
 * Convierte entre Simulacion (entidad) y SimulacionDto (JSON).
 * SOLID (S): un único lugar decide qué campos salen por HTTP y cómo se aplican los cambios
 * (aplicar: los campos nulos no se tocan, lo que permite PATCH).
 */
@Component
public class SimulacionMapper {

    public SimulacionDto toDto(Simulacion e) {
        return new SimulacionDto(e.getId(), e.getNombre(), e.getCantidad(), e.getSemilla(), e.getFechaBase(), e.getFactorLluvia(), e.getEstado(), e.getRegistrosGenerados(), e.getDuracionMs(),
                Tiempo.aMillis(e.getCreadoEn()), Tiempo.aMillis(e.getActualizadoEn()));
    }

    public void aplicar(SimulacionDto d, Simulacion e) {
        if (d.nombre() != null) e.setNombre(d.nombre());
        if (d.cantidad() != null) e.setCantidad(d.cantidad());
        if (d.semilla() != null) e.setSemilla(d.semilla());
        if (d.fechaBase() != null) e.setFechaBase(d.fechaBase());
        if (d.factorLluvia() != null) e.setFactorLluvia(d.factorLluvia());
        if (d.estado() != null) e.setEstado(d.estado());
        if (d.registrosGenerados() != null) e.setRegistrosGenerados(d.registrosGenerados());
        if (d.duracionMs() != null) e.setDuracionMs(d.duracionMs());
    }
}
