package edu.uio.troletrace.alerta.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Entidad JPA de la tabla "alerta": alertas de congestión por parada.
 * Conexión: la persiste AlertaRepository; el frontend nunca la ve directamente (sale como AlertaDto vía AlertaMapper).
 * Las fechas de creación/modificación las rellena JPA Auditing (EntidadAuditable).
 */
@Entity
@Table(name = "alerta")
public class Alerta extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "parada_id")
    private Long paradaId;

    @Column(name = "nivel")
    private String nivel;

    @Column(name = "mensaje")
    private String mensaje;

    @Column(name = "ocupacion_pct")
    private Integer ocupacionPct;

    @Column(name = "atendida")
    private Boolean atendida;

    @Column(name = "atendida_en")
    private Instant atendidaEn;

    /** Lectura de afluencia que disparó la alerta (FK → afluencia). */
    @Column(name = "afluencia_id")
    private Long afluenciaId;

    /** Carga masiva que la generó (FK → carga_datos), si vino de una. */
    @Column(name = "carga_id")
    private Long cargaId;

    public Long getAfluenciaId() { return afluenciaId; }
    public void setAfluenciaId(Long afluenciaId) { this.afluenciaId = afluenciaId; }
    public Long getCargaId() { return cargaId; }
    public void setCargaId(Long cargaId) { this.cargaId = cargaId; }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getParadaId() {
        return paradaId;
    }

    public void setParadaId(Long paradaId) {
        this.paradaId = paradaId;
    }

    public String getNivel() {
        return nivel;
    }

    public void setNivel(String nivel) {
        this.nivel = nivel;
    }

    public String getMensaje() {
        return mensaje;
    }

    public void setMensaje(String mensaje) {
        this.mensaje = mensaje;
    }

    public Integer getOcupacionPct() {
        return ocupacionPct;
    }

    public void setOcupacionPct(Integer ocupacionPct) {
        this.ocupacionPct = ocupacionPct;
    }

    public Boolean getAtendida() {
        return atendida;
    }

    public void setAtendida(Boolean atendida) {
        this.atendida = atendida;
    }

    public Instant getAtendidaEn() {
        return atendidaEn;
    }

    public void setAtendidaEn(Instant atendidaEn) {
        this.atendidaEn = atendidaEn;
    }
}
