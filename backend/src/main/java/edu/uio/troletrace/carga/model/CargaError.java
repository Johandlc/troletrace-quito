package edu.uio.troletrace.carga.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Entidad JPA de "carga_error": un registro rechazado de una carga y el motivo. Llaves: carga_id → carga_datos, parada_id → parada. */
@Entity
@Table(name = "carga_error")
public class CargaError {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "carga_id", nullable = false)
    private Long cargaId;
    @Column(name = "fila", nullable = false)
    private Integer fila;
    @Column(name = "codigo_parada")
    private String codigoParada;
    @Column(name = "parada_id")
    private Long paradaId;
    @Column(name = "codigo", nullable = false)
    private String codigo;
    @Column(name = "mensaje", nullable = false)
    private String mensaje;
    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn;

    public Long getId() { return id; }
    public Long getCargaId() { return cargaId; }
    public Integer getFila() { return fila; }
    public String getCodigoParada() { return codigoParada; }
    public Long getParadaId() { return paradaId; }
    public String getCodigo() { return codigo; }
    public String getMensaje() { return mensaje; }
    public Instant getCreadoEn() { return creadoEn; }
}
