package edu.uio.troletrace.auditoria.service;

import edu.uio.troletrace.auditoria.dto.ActividadDto;
import java.util.List;

/**
 * Contrato de la pista de auditoría (tabla actividad), con CRUD para la administración.
 * Conexión: todos los servicios que modifican datos llaman a registrar(); ActividadController expone el CRUD.
 */
public interface ActividadService {

    /** Registra un evento atribuido al usuario autenticado en el hilo actual (o "sistema"). */
    void registrar(String texto, String tono);

    /** Registra un evento atribuido a un usuario explícito (p. ej. durante el login, antes de crear la sesión). */
    void registrar(String texto, String tono, String usuario);

    List<ActividadDto> recientes();

    ActividadDto obtener(String id);

    ActividadDto crear(ActividadDto dto);

    ActividadDto actualizar(String id, ActividadDto dto);

    void eliminar(String id);
}
