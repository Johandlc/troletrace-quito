package edu.uio.troletrace.afluencia.service;

import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import org.springframework.context.ApplicationEventPublisher;
import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.afluencia.dto.AfluenciaDto;
import edu.uio.troletrace.afluencia.dto.LoteAfluencia;
import edu.uio.troletrace.afluencia.rules.ReglasAfluencia;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.exception.BusinessException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import edu.uio.troletrace.afluencia.mapper.AfluenciaMapper;
import edu.uio.troletrace.afluencia.model.Afluencia;
import edu.uio.troletrace.afluencia.repository.AfluenciaRepository;
import java.time.Instant;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import edu.uio.troletrace.shared.response.Pagina;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación de AfluenciaService: reglas de negocio de registros de afluencia (personas esperando en cada parada).
 * Transaccional, sin conocimiento de HTTP ni JSON. Cada alta y baja queda en la auditoría.
 */
@Service
@Transactional
public class AfluenciaServiceImpl implements AfluenciaService {

    private final AfluenciaRepository repository;
    private final AfluenciaMapper mapper;
    private final ActividadService actividad;
    private final ApplicationEventPublisher eventos;
    private final ParadaRepository paradas;
    private final JdbcTemplate jdbc;

    public AfluenciaServiceImpl(AfluenciaRepository repository, AfluenciaMapper mapper, ActividadService actividad,
                                ApplicationEventPublisher eventos, ParadaRepository paradas, JdbcTemplate jdbc) {
        this.repository = repository;
        this.mapper = mapper;
        this.actividad = actividad;
        this.eventos = eventos;
        this.paradas = paradas;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    @Override
    public Pagina<AfluenciaDto> listar(Long paradaId, String fuente, int pagina, int tamano) {
        Pageable p = PageRequest.of(Math.max(pagina, 0), Math.min(Math.max(tamano, 1), 500), Sort.by(Sort.Direction.DESC, "registradoEn"));
        boolean conFuente = fuente != null && !fuente.isBlank();
        Page<Afluencia> r;
        if (paradaId != null && conFuente) r = repository.findByParadaIdAndFuente(paradaId, fuente, p);
        else if (paradaId != null) r = repository.findByParadaId(paradaId, p);
        else if (conFuente) r = repository.findByFuente(fuente, p);
        else r = repository.findAll(p);
        return new Pagina<>(r.getContent().stream().map(mapper::toDto).toList(), r.getTotalElements(), r.getNumber(), r.getSize());
    }

    @Transactional(readOnly = true)
    @Override
    public AfluenciaDto obtener(Long id) {
        return mapper.toDto(buscar(id));
    }

    @Override
    public AfluenciaDto crear(AfluenciaDto dto) {
        Afluencia e = new Afluencia();
        mapper.aplicar(dto, e);
        if (e.getRegistradoEn() == null) e.setRegistradoEn(Instant.now());
        if (e.getIngresos() == null) e.setIngresos(0);
        if (e.getSalidas() == null) e.setSalidas(0);
        if (e.getSentido() == null) e.setSentido("SN");
        if (e.getFuente() == null) e.setFuente("MANUAL");
        validarReglas(e);
        Afluencia guardado = repository.saveAndFlush(e); // flush: un duplicado (UNIQUE) sale aquí como 409
        actividad.registrar("Registro de afluencia creado: #" + guardado.getId(), "int");
        eventos.publishEvent(new DatosActualizadosEvent("afluencia", guardado.getParadaId(), 1, guardado.getFuente()));
        return mapper.toDto(guardado);
    }

    @Override
    public AfluenciaDto reemplazar(Long id, AfluenciaDto dto) {
        Afluencia e = buscar(id);
        mapper.aplicar(dto, e);
        validarReglas(e);
        actividad.registrar("Registro de afluencia actualizado: #" + id, "neutral");
        return mapper.toDto(e);
    }

    @Override
    public AfluenciaDto actualizar(Long id, AfluenciaDto dto) {
        Afluencia e = buscar(id);
        mapper.aplicar(dto, e);
        return mapper.toDto(e);
    }

    @Override
    public void eliminar(Long id) {
        Afluencia e = buscar(id);
        repository.delete(e);
        actividad.registrar("Registro de afluencia eliminado: #" + id, "danger");
    }

    /** Reglas de negocio comunes (las mismas que se aplican a cada fila que llega por SOAP). */
    private void validarReglas(Afluencia e) {
        Parada p = e.getParadaId() == null ? null : paradas.findById(e.getParadaId()).orElse(null);
        ReglasAfluencia.Motivo m = ReglasAfluencia.validar(p, String.valueOf(e.getParadaId()), e.getRegistradoEn(), e.getPersonasEspera(),
                e.getIngresos(), e.getSalidas(), e.getSentido(), Instant.now());
        if (m != null) throw new BusinessException(m.mensaje());
    }

    @Override
    public LoteAfluencia.Resultado guardarLote(long cargaId, List<LoteAfluencia.Fila> filas, String fuente) {
        Map<String, Parada> porCodigo = new HashMap<>();
        paradas.findAll().forEach(p -> porCodigo.put(p.getCodigo().toUpperCase(), p));
        Instant ahora = Instant.now();

        // 1) validar fila por fila
        record Valida(int linea, Parada parada, LoteAfluencia.Fila f) {
        }
        List<Valida> validas = new ArrayList<>();
        List<LoteAfluencia.Rechazo> rechazos = new ArrayList<>();
        for (LoteAfluencia.Fila f : filas) {
            Parada p = f.codigoParada() == null ? null : porCodigo.get(f.codigoParada().trim().toUpperCase());
            if (f.errorCodigo() != null) {
                rechazos.add(new LoteAfluencia.Rechazo(f.linea(), f.codigoParada(), p == null ? null : p.getId(), f.errorCodigo(), f.errorMensaje()));
                continue;
            }
            ReglasAfluencia.Motivo m = ReglasAfluencia.validar(p, f.codigoParada(), f.fecha(), f.personas(), f.ingresos(), f.salidas(), f.sentido(), ahora);
            if (m != null) rechazos.add(new LoteAfluencia.Rechazo(f.linea(), f.codigoParada(), p == null ? null : p.getId(), m.codigo(), m.mensaje()));
            else validas.add(new Valida(f.linea(), p, f));
        }

        // 2) JDBC batch: las que ya existían no se insertan (devuelven 0) y se cuentan como duplicadas
        List<LoteAfluencia.Rechazo> duplicados = new ArrayList<>();
        int insertadas = 0;
        if (!validas.isEmpty()) {
            int[][] r = jdbc.batchUpdate("""
                    INSERT INTO afluencia (parada_id, registrado_en, personas_espera, ingresos, salidas, sentido, fuente, carga_id, creado_en, actualizado_en)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, now(), now())
                    ON CONFLICT ON CONSTRAINT uq_afluencia_lectura DO NOTHING""", validas, 1000, (ps, v) -> {
                ps.setLong(1, v.parada().getId());
                ps.setTimestamp(2, Timestamp.from(v.f().fecha()));
                ps.setInt(3, v.f().personas());
                ps.setInt(4, v.f().ingresos() == null ? 0 : v.f().ingresos());
                ps.setInt(5, v.f().salidas() == null ? 0 : v.f().salidas());
                ps.setString(6, v.f().sentido() == null ? "SN" : v.f().sentido());
                ps.setString(7, fuente);
                ps.setLong(8, cargaId);
            });
            int k = 0;
            for (int[] bloque : r) {
                for (int n : bloque) {
                    Valida v = validas.get(k++);
                    if (n > 0 || n == java.sql.Statement.SUCCESS_NO_INFO) insertadas++;
                    else duplicados.add(new LoteAfluencia.Rechazo(v.linea(), v.parada().getCodigo(), v.parada().getId(), "DUPLICADO",
                            "Ya existe una lectura de " + v.parada().getNombre() + " en " + v.f().fecha()));
                }
            }
        }

        // 3) el reporte: cada fila que no entró queda con su número de línea
        List<LoteAfluencia.Rechazo> reporte = new ArrayList<>(rechazos);
        reporte.addAll(duplicados);
        if (!reporte.isEmpty()) {
            jdbc.batchUpdate("INSERT INTO carga_error (carga_id, fila, codigo_parada, parada_id, codigo, mensaje) VALUES (?, ?, ?, ?, ?, ?)",
                    reporte, 1000, (ps, x) -> {
                        ps.setLong(1, cargaId);
                        ps.setInt(2, x.linea());
                        ps.setString(3, x.codigoParada() == null ? null : x.codigoParada().length() > 20 ? x.codigoParada().substring(0, 20) : x.codigoParada());
                        ps.setObject(4, x.paradaId());
                        ps.setString(5, x.codigo());
                        ps.setString(6, x.mensaje().length() > 300 ? x.mensaje().substring(0, 300) : x.mensaje());
                    });
        }
        jdbc.update("""
                UPDATE carga_datos SET procesados = procesados + ?, guardados = guardados + ?, duplicados = duplicados + ?,
                       rechazados = rechazados + ?, lotes = lotes + 1, actualizado_en = now() WHERE id = ?""",
                filas.size(), insertadas, duplicados.size(), rechazos.size(), cargaId);
        return new LoteAfluencia.Resultado(filas.size(), insertadas, duplicados.size(), rechazos.size(), rechazos, duplicados);
    }

    private Afluencia buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Registro de afluencia", id));
    }
}
