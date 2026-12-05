package edu.uio.troletrace.clima.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Entidad JPA de la tabla "lectura_clima": lecturas de clima de Quito traídas de la API externa Open-Meteo.
 * Conexión: la persiste LecturaClimaRepository; el frontend nunca la ve directamente (sale como LecturaClimaDto vía LecturaClimaMapper).
 * Las fechas de creación/modificación las rellena JPA Auditing (EntidadAuditable).
 */
@Entity
@Table(name = "lectura_clima")
public class LecturaClima extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "registrado_en")
    private Instant registradoEn;

    @Column(name = "temperatura")
    private Double temperatura;

    @Column(name = "precipitacion")
    private Double precipitacion;

    @Column(name = "probabilidad_lluvia")
    private Integer probabilidadLluvia;

    @Column(name = "codigo_tiempo")
    private Integer codigoTiempo;

    @Column(name = "descripcion")
    private String descripcion;

    @Column(name = "fuente")
    private String fuente;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Instant getRegistradoEn() {
        return registradoEn;
    }

    public void setRegistradoEn(Instant registradoEn) {
        this.registradoEn = registradoEn;
    }

    public Double getTemperatura() {
        return temperatura;
    }

    public void setTemperatura(Double temperatura) {
        this.temperatura = temperatura;
    }

    public Double getPrecipitacion() {
        return precipitacion;
    }

    public void setPrecipitacion(Double precipitacion) {
        this.precipitacion = precipitacion;
    }

    public Integer getProbabilidadLluvia() {
        return probabilidadLluvia;
    }

    public void setProbabilidadLluvia(Integer probabilidadLluvia) {
        this.probabilidadLluvia = probabilidadLluvia;
    }

    public Integer getCodigoTiempo() {
        return codigoTiempo;
    }

    public void setCodigoTiempo(Integer codigoTiempo) {
        this.codigoTiempo = codigoTiempo;
    }

    public String getDescripcion() {
        return descripcion;
    }

    public void setDescripcion(String descripcion) {
        this.descripcion = descripcion;
    }

    public String getFuente() {
        return fuente;
    }

    public void setFuente(String fuente) {
        this.fuente = fuente;
    }
}
