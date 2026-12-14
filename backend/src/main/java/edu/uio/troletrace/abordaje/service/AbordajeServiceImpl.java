package edu.uio.troletrace.abordaje.service;

import edu.uio.troletrace.abordaje.dto.AbordajeDto;
import edu.uio.troletrace.abordaje.dto.AbordajeRequest;
import edu.uio.troletrace.abordaje.repository.AbordajeRepository;
import edu.uio.troletrace.auditoria.service.ActividadService;
import edu.uio.troletrace.eventos.DatosActualizadosEvent;
import edu.uio.troletrace.shared.exception.ResourceNotFoundException;
import edu.uio.troletrace.shared.response.Pagina;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

/**
 * Reglas del abordaje. La transacción JDBC vive en el repositorio (JdbcAbordajeRepository);
 * aquí se decide qué pasa después del commit: auditoría y aviso en vivo a las pantallas.
 */
@Service
public class AbordajeServiceImpl implements AbordajeService {

    private final AbordajeRepository repository;
    private final ActividadService actividad;
    private final ApplicationEventPublisher eventos;

    public AbordajeServiceImpl(AbordajeRepository repository, ActividadService actividad, ApplicationEventPublisher eventos) {
        this.repository = repository;
        this.actividad = actividad;
        this.eventos = eventos;
    }

    @Override
    public AbordajeDto registrar(AbordajeRequest r, Long usuarioId) {
        AbordajeDto a = repository.registrar(r, usuarioId);
        actividad.registrar("Abordaje #" + a.id() + ": " + a.unidad() + " en " + a.parada() + " (+" + a.suben() + " / −" + a.bajan()
                + ", ocupación " + a.ocupacionDespues() + "/" + a.capacidadUnidad() + ", USD " + a.tarifaCobrada() + ")", "int");
        eventos.publishEvent(new DatosActualizadosEvent("afluencia", a.paradaId(), 1, "MANUAL"));
        return a;
    }

    @Override
    public Pagina<AbordajeDto> listar(Long unidadId, int pagina, int tamano) {
        return repository.listar(unidadId, pagina, tamano);
    }

    @Override
    public AbordajeDto obtener(long id) {
        return repository.buscar(id).orElseThrow(() -> new ResourceNotFoundException("Abordaje", id));
    }
}
