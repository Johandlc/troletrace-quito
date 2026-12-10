package edu.uio.troletrace.afluencia.model;

import edu.uio.troletrace.shared.model.EntidadAuditable;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Entidad JPA de la tabla "afluencia": registros de afluencia (personas esperando en cada parada).
 * Conexión: la persiste AfluenciaRepository; el frontend nunca la ve directamente (sale como AfluenciaDto vía AfluenciaMapper).
 * Las fechas de creación/modificación las rellena JPA Auditing (EntidadAuditable).
 */
@Entity
@Table(name = "afluencia")
public class Afluencia extends EntidadAuditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "parada_id")
    private Long paradaId;

    @Column(name = "registrado_en")
    private Instant registradoEn;

    @Column(name = "personas_espera")
    private Integer personasEspera;

    @Column(name = "ingresos")
    private Integer ingresos;

    @Column(name = "salidas")
    private Integer salidas;

    @Column(name = "sentido")
    private String sentido;

    @Column(name = "fuente")
    private String fuente;

    @Column(name = "simulacion_id")
    private Long simulacionId;

    /** Carga masiva de la que vino (FK → carga_datos); null si se registró uno a uno. */
    @Column(name = "carga_id")
    private Long cargaId;

    /** Clima de Quito al registrarse (FK → lectura_clima). */
    @Column(name = "lectura_clima_id")
    private Long lecturaClimaId;

    public Long getCargaId() { return cargaId; }
    public void setCargaId(Long cargaId) { this.cargaId = cargaId; }
    public Long getLecturaClimaId() { return lecturaClimaId; }
    public void setLecturaClimaId(Long lecturaClimaId) { this.lecturaClimaId = lecturaClimaId; }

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

    public Instant getRegistradoEn() {
        return registradoEn;
    }

    public void setRegistradoEn(Instant registradoEn) {
        this.registradoEn = registradoEn;
    }

    public Integer getPersonasEspera() {
        return personasEspera;
    }

    public void setPersonasEspera(Integer personasEspera) {
        this.personasEspera = personasEspera;
    }

    public Integer getIngresos() {
        return ingresos;
    }

    public void setIngresos(Integer ingresos) {
        this.ingresos = ingresos;
    }

    public Integer getSalidas() {
        return salidas;
    }

    public void setSalidas(Integer salidas) {
        this.salidas = salidas;
    }

    public String getSentido() {
        return sentido;
    }

    public void setSentido(String sentido) {
        this.sentido = sentido;
    }

    public String getFuente() {
        return fuente;
    }

    public void setFuente(String fuente) {
        this.fuente = fuente;
    }

    public Long getSimulacionId() {
        return simulacionId;
    }

    public void setSimulacionId(Long simulacionId) {
        this.simulacionId = simulacionId;
    }
}
