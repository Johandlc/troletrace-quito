package edu.uio.troletrace.simulacion.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

/**
 * Entidad JPA de la tabla "simulacion": lotes de simulación de afluencia.
 * Conexión: la persiste SimulacionRepository; el frontend nunca la ve directamente (sale como SimulacionDto vía SimulacionMapper).
 * Las fechas de creación/modificación las rellena JPA Auditing (EntidadAuditable).
 */
@Entity
@Table(name = "simulacion")
public class Simulacion extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nombre")
    private String nombre;

    @Column(name = "cantidad")
    private Integer cantidad;

    @Column(name = "semilla")
    private Long semilla;

    @Column(name = "fecha_base")
    private LocalDate fechaBase;

    @Column(name = "factor_lluvia")
    private Double factorLluvia;

    @Column(name = "estado")
    private String estado;

    @Column(name = "registros_generados")
    private Integer registrosGenerados;

    @Column(name = "duracion_ms")
    private Long duracionMs;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNombre() {
        return nombre;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public Integer getCantidad() {
        return cantidad;
    }

    public void setCantidad(Integer cantidad) {
        this.cantidad = cantidad;
    }

    public Long getSemilla() {
        return semilla;
    }

    public void setSemilla(Long semilla) {
        this.semilla = semilla;
    }

    public LocalDate getFechaBase() {
        return fechaBase;
    }

    public void setFechaBase(LocalDate fechaBase) {
        this.fechaBase = fechaBase;
    }

    public Double getFactorLluvia() {
        return factorLluvia;
    }

    public void setFactorLluvia(Double factorLluvia) {
        this.factorLluvia = factorLluvia;
    }

    public String getEstado() {
        return estado;
    }

    public void setEstado(String estado) {
        this.estado = estado;
    }

    public Integer getRegistrosGenerados() {
        return registrosGenerados;
    }

    public void setRegistrosGenerados(Integer registrosGenerados) {
        this.registrosGenerados = registrosGenerados;
    }

    public Long getDuracionMs() {
        return duracionMs;
    }

    public void setDuracionMs(Long duracionMs) {
        this.duracionMs = duracionMs;
    }
}
