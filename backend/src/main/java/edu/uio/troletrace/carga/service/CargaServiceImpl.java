package edu.uio.troletrace.carga.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.carga.dto.CargaDto;
import edu.uio.troletrace.carga.dto.CargaErrorDto;
import edu.uio.troletrace.carga.model.CargaDatos;
import edu.uio.troletrace.carga.model.CargaError;
import edu.uio.troletrace.carga.repository.CargaDatosRepository;
import edu.uio.troletrace.carga.repository.CargaErrorRepository;
import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import edu.uio.troletrace.shared.exception.BusinessException;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import edu.uio.troletrace.shared.response.Pagina;
import edu.uio.troletrace.shared.util.Tiempo;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class CargaServiceImpl implements CargaService {

    private final CargaDatosRepository repository;
    private final CargaErrorRepository errores;
    private final ActividadService actividad;
    private final JdbcTemplate jdbc;
    private final ApplicationEventPublisher eventos;

    public CargaServiceImpl(CargaDatosRepository repository, CargaErrorRepository errores, ActividadService actividad,
                            JdbcTemplate jdbc, ApplicationEventPublisher eventos) {
        this.repository = repository;
        this.errores = errores;
        this.actividad = actividad;
        this.jdbc = jdbc;
        this.eventos = eventos;
    }

    @Override
    public CargaDto abrirExterna(long sistemaId, String archivo, int totalFilas, int tamanoLote) {
        if (totalFilas < 1 || totalFilas > 1_000_000) throw new BusinessException("totalFilas debe estar entre 1 y 1 000 000");
        CargaDatos c = new CargaDatos();
        c.setTipo("SOAP");
        c.setSolicitados(totalFilas);
        c.setEstado("EN_PROCESO");
        c.setSistemaExternoId(sistemaId);
        c.setArchivo(archivo == null ? null : archivo.length() > 120 ? archivo.substring(0, 120) : archivo);
        c.setTamanoLote(tamanoLote);
        c.setIniciadoEn(java.time.Instant.now());
        repository.saveAndFlush(c);
        return dto(c, null);
    }

    @Override
    public void verificarAbierta(long cargaId, long sistemaId) {
        CargaDatos c = buscar(cargaId);
        if (!Long.valueOf(sistemaId).equals(c.getSistemaExternoId())) throw new BusinessException("La carga #" + cargaId + " pertenece a otro sistema");
        if (!"EN_PROCESO".equals(c.getEstado())) throw new BusinessException("La carga #" + cargaId + " ya está cerrada (" + c.getEstado() + ")");
    }

    @Override
    public CargaDto cerrar(long cargaId) {
        jdbc.update("""
                UPDATE carga_datos SET estado = CASE WHEN rechazados + duplicados > 0 THEN 'CON_ERRORES' ELSE 'COMPLETADA' END,
                       mensaje = guardados || ' insertadas, ' || duplicados || ' duplicadas y ' || rechazados || ' rechazadas de ' || procesados
                                 || CASE WHEN procesados < solicitados THEN ' (se anunciaron ' || solicitados || ')' ELSE '' END,
                       terminado_en = now(), duracion_ms = (extract(epoch FROM now() - iniciado_en) * 1000)::bigint, actualizado_en = now()
                WHERE id = ? AND estado = 'EN_PROCESO'""", cargaId);
        // una alerta CRITICA por parada que haya llegado a su capacidad, enlazada a la lectura más alta
        jdbc.update("""
                INSERT INTO alerta (parada_id, nivel, mensaje, ocupacion_pct, atendida, afluencia_id, carga_id, creado_en, actualizado_en)
                SELECT DISTINCT ON (a.parada_id) a.parada_id, 'CRITICA',
                       '[Carga SOAP #' || a.carga_id || '] ' || p.nombre || ': ' || a.personas_espera || ' personas esperando ('
                         || round(a.personas_espera * 100.0 / p.capacidad) || ' % de capacidad)',
                       round(a.personas_espera * 100.0 / p.capacidad), FALSE, a.id, a.carga_id, now(), now()
                FROM afluencia a JOIN parada p ON p.id = a.parada_id
                WHERE a.carga_id = ? AND a.personas_espera * 100.0 / p.capacidad >= 100
                ORDER BY a.parada_id, a.personas_espera DESC""", cargaId);
        CargaDto d = obtener(cargaId);
        actividad.registrar("Carga SOAP #" + cargaId + (d.sistemaExterno() == null ? "" : " de " + d.sistemaExterno()) + ": " + d.mensaje(),
                "COMPLETADA".equals(d.estado()) ? "ext" : "warn", "sistema");
        eventos.publishEvent(new DatosActualizadosEvent("carga", null, d.guardados() == null ? 0 : d.guardados(), "SOAP"));
        return d;
    }

    @Transactional(readOnly = true)
    @Override
    public List<CargaDto> listar() {
        return repository.findTop100ByOrderByIniciadoEnDesc().stream().map(c -> dto(c, null)).toList();
    }

    @Transactional(readOnly = true)
    @Override
    public CargaDto obtener(Long id) {
        CargaDatos c = buscar(id);
        Map<String, Long> porCodigo = new LinkedHashMap<>();
        for (Object[] f : errores.contarPorCodigo(id)) porCodigo.put((String) f[0], (Long) f[1]);
        return dto(c, porCodigo);
    }

    @Transactional(readOnly = true)
    @Override
    public Pagina<CargaErrorDto> errores(Long id, String codigo, int pagina, int tamano) {
        buscar(id);
        var pr = PageRequest.of(Math.max(0, pagina), Math.min(500, Math.max(1, tamano)));
        Page<CargaError> p = codigo == null || codigo.isBlank()
                ? errores.findByCargaIdOrderByFilaAsc(id, pr)
                : errores.findByCargaIdAndCodigoOrderByFilaAsc(id, codigo, pr);
        return new Pagina<>(p.getContent().stream().map(e -> new CargaErrorDto(e.getId(), e.getCargaId(), e.getFila(), e.getCodigoParada(),
                e.getParadaId(), e.getCodigo(), e.getMensaje(), Tiempo.aMillis(e.getCreadoEn()))).toList(), p.getTotalElements(), p.getNumber(), p.getSize());
    }

    /** Sólo se edita la nota (mensaje): los conteos los escribe el proceso de carga. */
    @Override
    public CargaDto actualizar(Long id, CargaDto dto) {
        CargaDatos c = buscar(id);
        if (dto.mensaje() != null) c.setMensaje(dto.mensaje().isBlank() ? null : dto.mensaje().trim());
        return dto(c, null);
    }

    /** Borrar una carga borra en cascada sus registros de afluencia, alertas y errores (llaves foráneas ON DELETE CASCADE). */
    @Override
    public void eliminar(Long id) {
        CargaDatos c = buscar(id);
        if ("EN_PROCESO".equals(c.getEstado())) throw new BusinessException("La carga #" + id + " sigue en proceso; espera a que termine");
        repository.delete(c);
        repository.flush(); // el DELETE llega ya a PostgreSQL, que borra en cascada afluencia, carga_error y alertas
        actividad.registrar("Carga #" + id + " eliminada con sus " + c.getGuardados() + " registros", "danger");
    }

    private CargaDto dto(CargaDatos c, Map<String, Long> porCodigo) {
        String sistema = c.getSistemaExternoId() == null ? null
                : jdbc.query("SELECT codigo FROM sistema_externo WHERE id = ?", rs -> rs.next() ? rs.getString(1) : null, c.getSistemaExternoId());
        return new CargaDto(c.getId(), c.getTipo(), c.getSolicitados(), c.getProcesados(), c.getGuardados(), c.getRechazados(),
                c.getPorcentajeErrores(), c.getEstado(), c.getMensaje(), c.getDuracionMs(), c.getUsuarioId(),
                Tiempo.aMillis(c.getIniciadoEn()), Tiempo.aMillis(c.getTerminadoEn()), c.getDuplicados(), sistema,
                c.getArchivo(), c.getTamanoLote(), c.getLotes(), porCodigo);
    }

    private CargaDatos buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Carga", id));
    }
}
