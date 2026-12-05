package edu.uio.troletrace.aviso.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Entidad JPA de "aviso": avisar al usuario cuando una parada baje de cierto % de ocupación. */
@Entity
@Table(name = "aviso")
public class Aviso extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "parada_id", nullable = false)
    private Long paradaId;

    @Column(name = "umbral_pct", nullable = false)
    private Integer umbralPct;

    @Column(name = "hora_desde")
    private String horaDesde;

    @Column(name = "hora_hasta")
    private String horaHasta;

    @Column(name = "activo", nullable = false)
    private Boolean activo = Boolean.TRUE;

    @Column(name = "ultimo_envio")
    private Instant ultimoEnvio;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }
    public Long getParadaId() { return paradaId; }
    public void setParadaId(Long paradaId) { this.paradaId = paradaId; }
    public Integer getUmbralPct() { return umbralPct; }
    public void setUmbralPct(Integer umbralPct) { this.umbralPct = umbralPct; }
    public String getHoraDesde() { return horaDesde; }
    public void setHoraDesde(String horaDesde) { this.horaDesde = horaDesde; }
    public String getHoraHasta() { return horaHasta; }
    public void setHoraHasta(String horaHasta) { this.horaHasta = horaHasta; }
    public Boolean getActivo() { return activo; }
    public void setActivo(Boolean activo) { this.activo = activo; }
    public Instant getUltimoEnvio() { return ultimoEnvio; }
    public void setUltimoEnvio(Instant ultimoEnvio) { this.ultimoEnvio = ultimoEnvio; }
}
