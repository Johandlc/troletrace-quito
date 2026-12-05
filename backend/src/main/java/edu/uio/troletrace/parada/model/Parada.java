package edu.uio.troletrace.parada.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;


/**
 * Entidad JPA de la tabla "parada": paradas y estaciones del corredor Trolebús.
 * Conexión: la persiste ParadaRepository; el frontend nunca la ve directamente (sale como ParadaDto vía ParadaMapper).
 * Las fechas de creación/modificación las rellena JPA Auditing (EntidadAuditable).
 */
@Entity
@Table(name = "parada")
public class Parada extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "codigo")
    private String codigo;

    @Column(name = "nombre")
    private String nombre;

    @Column(name = "tipo")
    private String tipo;

    @Column(name = "orden")
    private Integer orden;

    @Column(name = "latitud")
    private Double latitud;

    @Column(name = "longitud")
    private Double longitud;

    @Column(name = "km_desde_labrador")
    private Double kmDesdeLabrador;

    @Column(name = "capacidad")
    private Integer capacidad;

    @Column(name = "sector")
    private String sector;

    @Column(name = "conexiones")
    private String conexiones;

    @Column(name = "activa")
    private Boolean activa;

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

    public String getNombre() {
        return nombre;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public String getTipo() {
        return tipo;
    }

    public void setTipo(String tipo) {
        this.tipo = tipo;
    }

    public Integer getOrden() {
        return orden;
    }

    public void setOrden(Integer orden) {
        this.orden = orden;
    }

    public Double getLatitud() {
        return latitud;
    }

    public void setLatitud(Double latitud) {
        this.latitud = latitud;
    }

    public Double getLongitud() {
        return longitud;
    }

    public void setLongitud(Double longitud) {
        this.longitud = longitud;
    }

    public Double getKmDesdeLabrador() {
        return kmDesdeLabrador;
    }

    public void setKmDesdeLabrador(Double kmDesdeLabrador) {
        this.kmDesdeLabrador = kmDesdeLabrador;
    }

    public Integer getCapacidad() {
        return capacidad;
    }

    public void setCapacidad(Integer capacidad) {
        this.capacidad = capacidad;
    }

    public String getSector() {
        return sector;
    }

    public void setSector(String sector) {
        this.sector = sector;
    }

    public String getConexiones() {
        return conexiones;
    }

    public void setConexiones(String conexiones) {
        this.conexiones = conexiones;
    }

    public Boolean getActiva() {
        return activa;
    }

    public void setActiva(Boolean activa) {
        this.activa = activa;
    }
}
