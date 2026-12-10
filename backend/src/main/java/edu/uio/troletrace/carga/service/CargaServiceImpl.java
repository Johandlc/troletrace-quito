package edu.uio.troletrace.carga.service;

import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.carga.dto.CargaDto;
import edu.uio.troletrace.carga.dto.CargaErrorDto;
import edu.uio.troletrace.carga.model.CargaDatos;
import edu.uio.troletrace.carga.model.CargaError;
import edu.uio.troletrace.carga.repository.CargaDatosRepository;
import edu.uio.troletrace.carga.repository.CargaErrorRepository;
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

    public CargaServiceImpl(CargaDatosRepository repository, CargaErrorRepository errores, ActividadService actividad) {
        this.repository = repository;
        this.errores = errores;
        this.actividad = actividad;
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

    static CargaDto dto(CargaDatos c, Map<String, Long> porCodigo) {
        return new CargaDto(c.getId(), c.getTipo(), c.getSolicitados(), c.getProcesados(), c.getGuardados(), c.getRechazados(),
                c.getPorcentajeErrores(), c.getEstado(), c.getMensaje(), c.getDuracionMs(), c.getUsuarioId(),
                Tiempo.aMillis(c.getIniciadoEn()), Tiempo.aMillis(c.getTerminadoEn()), porCodigo);
    }

    private CargaDatos buscar(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Carga", id));
    }
}
