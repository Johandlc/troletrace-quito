package edu.uio.troletrace.unidad.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;


/**
 * Entidad JPA de la tabla "unidad": unidades (trolebuses eléctricos) de la flota.
 * Conexión: la persiste UnidadRepository; el frontend nunca la ve directamente (sale como UnidadDto vía UnidadMapper).
 * Las fechas de creación/modificación las rellena JPA Auditing (EntidadAuditable).
 */
@Entity
@Table(name = "unidad")
public class Unidad extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "codigo")
    private String codigo;

    @Column(name = "modelo")
    private String modelo;

    @Column(name = "capacidad")
    private Integer capacidad;

    @Column(name = "estado")
    private String estado;

    @Column(name = "ruta_id")
    private Long rutaId;

    @Column(name = "parada_actual_id")
    private Long paradaActualId;

    @Column(name = "ocupacion")
    private Integer ocupacion;

    @Column(name = "anio")
    private Integer anio;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getCodigo() {
        return codigo;
    }

    public void setCodigo(String codigo) {
        this.codigo = codigo;
    }

    public String getModelo() {
        return modelo;
    }

    public void setModelo(String modelo) {
        this.modelo = modelo;
    }

    public Integer getCapacidad() {
        return capacidad;
    }

    public void setCapacidad(Integer capacidad) {
        this.capacidad = capacidad;
    }

    public String getEstado() {
        return estado;
    }

    public void setEstado(String estado) {
        this.estado = estado;
    }

    public Long getRutaId() {
        return rutaId;
    }

    public void setRutaId(Long rutaId) {
        this.rutaId = rutaId;
    }

    public Long getParadaActualId() {
        return paradaActualId;
    }

    public void setParadaActualId(Long paradaActualId) {
        this.paradaActualId = paradaActualId;
    }

    public Integer getOcupacion() {
        return ocupacion;
    }

    public void setOcupacion(Integer ocupacion) {
        this.ocupacion = ocupacion;
    }

    public Integer getAnio() {
        return anio;
    }

    public void setAnio(Integer anio) {
        this.anio = anio;
    }
}
