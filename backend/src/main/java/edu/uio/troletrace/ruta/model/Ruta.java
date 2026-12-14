package edu.uio.troletrace.ruta.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import java.math.BigDecimal;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalTime;

/**
 * Entidad JPA de la tabla "ruta": circuitos del Trolebús (C1, C2, C4, C6…).
 * Conexión: la persiste RutaRepository; el frontend nunca la ve directamente (sale como RutaDto vía RutaMapper).
 * Las fechas de creación/modificación las rellena JPA Auditing (EntidadAuditable).
 */
@Entity
@Table(name = "ruta")
public class Ruta extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "codigo")
    private String codigo;

    @Column(name = "nombre")
    private String nombre;

    @Column(name = "descripcion")
    private String descripcion;

    @Column(name = "parada_origen_id")
    private Long paradaOrigenId;

    @Column(name = "parada_destino_id")
    private Long paradaDestinoId;

    @Column(name = "color")
    private String color;

    @Column(name = "frecuencia_min")
    private Integer frecuenciaMin;

    @Column(name = "hora_inicio")
    private LocalTime horaInicio;

    @Column(name = "hora_fin")
    private LocalTime horaFin;

    @Column(name = "velocidad_kmh")
    private Double velocidadKmh;

    @Column(name = "activa")
    private Boolean activa;

    /** Pasaje en USD: NUMERIC(10,2) en la base, BigDecimal en Java (nunca double para dinero). */
    @Column(name = "tarifa", precision = 10, scale = 2)
    private BigDecimal tarifa;

    public BigDecimal getTarifa() { return tarifa; }
    public void setTarifa(BigDecimal tarifa) { this.tarifa = tarifa; }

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

    public String getDescripcion() {
        return descripcion;
    }

    public void setDescripcion(String descripcion) {
        this.descripcion = descripcion;
    }

    public Long getParadaOrigenId() {
        return paradaOrigenId;
    }

    public void setParadaOrigenId(Long paradaOrigenId) {
        this.paradaOrigenId = paradaOrigenId;
    }

    public Long getParadaDestinoId() {
        return paradaDestinoId;
    }

    public void setParadaDestinoId(Long paradaDestinoId) {
        this.paradaDestinoId = paradaDestinoId;
    }

    public String getColor() {
        return color;
    }

    public void setColor(String color) {
        this.color = color;
    }

    public Integer getFrecuenciaMin() {
        return frecuenciaMin;
    }

    public void setFrecuenciaMin(Integer frecuenciaMin) {
        this.frecuenciaMin = frecuenciaMin;
    }

    public LocalTime getHoraInicio() {
        return horaInicio;
    }

    public void setHoraInicio(LocalTime horaInicio) {
        this.horaInicio = horaInicio;
    }

    public LocalTime getHoraFin() {
        return horaFin;
    }

    public void setHoraFin(LocalTime horaFin) {
        this.horaFin = horaFin;
    }

    public Double getVelocidadKmh() {
        return velocidadKmh;
    }

    public void setVelocidadKmh(Double velocidadKmh) {
        this.velocidadKmh = velocidadKmh;
    }

    public Boolean getActiva() {
        return activa;
    }

    public void setActiva(Boolean activa) {
        this.activa = activa;
    }
}
