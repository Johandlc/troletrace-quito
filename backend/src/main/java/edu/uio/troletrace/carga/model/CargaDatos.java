package edu.uio.troletrace.carga.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Entidad JPA de "carga_datos": una carga masiva de afluencia (SOAP simulado, SOAP por lotes, CSV…)
 * con cuántos registros se pidieron, se guardaron y se rechazaron.
 * Relaciones (llaves foráneas en V5): usuario_id → usuario; afluencia.carga_id, alerta.carga_id y
 * carga_error.carga_id apuntan aquí (borrar la carga borra sus datos).
 */
@Entity
@Table(name = "carga_datos")
public class CargaDatos extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "tipo", nullable = false)
    private String tipo;
    @Column(name = "solicitados", nullable = false)
    private Integer solicitados;
    @Column(name = "procesados", nullable = false)
    private Integer procesados = 0;
    @Column(name = "guardados", nullable = false)
    private Integer guardados = 0;
    @Column(name = "rechazados", nullable = false)
    private Integer rechazados = 0;
    @Column(name = "porcentaje_errores", nullable = false)
    private Integer porcentajeErrores = 0;
    @Column(name = "estado", nullable = false)
    private String estado;
    @Column(name = "mensaje")
    private String mensaje;
    @Column(name = "duracion_ms")
    private Long duracionMs;
    @Column(name = "usuario_id")
    private Long usuarioId;
    @Column(name = "iniciado_en", nullable = false)
    private Instant iniciadoEn;
    @Column(name = "terminado_en")
    private Instant terminadoEn;
    /** Filas que ya existían (UNIQUE + ON CONFLICT DO NOTHING): no detienen la carga. */
    @Column(name = "duplicados", nullable = false)
    private Integer duplicados = 0;
    /** Sistema externo que envió la carga por SOAP (FK → sistema_externo; credencial validada en el sobre). */
    @Column(name = "sistema_externo_id")
    private Long sistemaExternoId;
    @Column(name = "archivo")
    private String archivo;
    @Column(name = "tamano_lote")
    private Integer tamanoLote;
    @Column(name = "lotes", nullable = false)
    private Integer lotes = 0;

    public Integer getDuplicados() { return duplicados; }
    public void setDuplicados(Integer duplicados) { this.duplicados = duplicados; }
    public Long getSistemaExternoId() { return sistemaExternoId; }
    public void setSistemaExternoId(Long sistemaExternoId) { this.sistemaExternoId = sistemaExternoId; }
    public String getArchivo() { return archivo; }
    public void setArchivo(String archivo) { this.archivo = archivo; }
    public Integer getTamanoLote() { return tamanoLote; }
    public void setTamanoLote(Integer tamanoLote) { this.tamanoLote = tamanoLote; }
    public Integer getLotes() { return lotes; }
    public void setLotes(Integer lotes) { this.lotes = lotes; }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTipo() { return tipo; }
    public void setTipo(String tipo) { this.tipo = tipo; }
    public Integer getSolicitados() { return solicitados; }
    public void setSolicitados(Integer solicitados) { this.solicitados = solicitados; }
    public Integer getProcesados() { return procesados; }
    public void setProcesados(Integer procesados) { this.procesados = procesados; }
    public Integer getGuardados() { return guardados; }
    public void setGuardados(Integer guardados) { this.guardados = guardados; }
    public Integer getRechazados() { return rechazados; }
    public void setRechazados(Integer rechazados) { this.rechazados = rechazados; }
    public Integer getPorcentajeErrores() { return porcentajeErrores; }
    public void setPorcentajeErrores(Integer porcentajeErrores) { this.porcentajeErrores = porcentajeErrores; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public String getMensaje() { return mensaje; }
    public void setMensaje(String mensaje) { this.mensaje = mensaje; }
    public Long getDuracionMs() { return duracionMs; }
    public void setDuracionMs(Long duracionMs) { this.duracionMs = duracionMs; }
    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }
    public Instant getIniciadoEn() { return iniciadoEn; }
    public void setIniciadoEn(Instant iniciadoEn) { this.iniciadoEn = iniciadoEn; }
    public Instant getTerminadoEn() { return terminadoEn; }
    public void setTerminadoEn(Instant terminadoEn) { this.terminadoEn = terminadoEn; }
}
