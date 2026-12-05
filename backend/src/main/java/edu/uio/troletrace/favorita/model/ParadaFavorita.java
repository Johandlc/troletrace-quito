package edu.uio.troletrace.favorita.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Entidad JPA de "parada_favorita": una parada marcada con estrella por un usuario. */
@Entity
@Table(name = "parada_favorita")
public class ParadaFavorita extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "parada_id", nullable = false)
    private Long paradaId;

    @Column(name = "alias")
    private String alias;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }
    public Long getParadaId() { return paradaId; }
    public void setParadaId(Long paradaId) { this.paradaId = paradaId; }
    public String getAlias() { return alias; }
    public void setAlias(String alias) { this.alias = alias; }
}
