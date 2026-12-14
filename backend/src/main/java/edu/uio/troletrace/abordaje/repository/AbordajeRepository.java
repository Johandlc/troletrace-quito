package edu.uio.troletrace.abordaje.repository;

import edu.uio.troletrace.abordaje.dto.AbordajeDto;
import edu.uio.troletrace.abordaje.dto.AbordajeRequest;
import edu.uio.troletrace.shared.response.Pagina;
import java.util.Optional;

/** Acceso a datos de abordajes (JDBC). La operación registrar es todo o nada. */
public interface AbordajeRepository {

    AbordajeDto registrar(AbordajeRequest r, Long usuarioId);

    Pagina<AbordajeDto> listar(Long unidadId, int pagina, int tamano);

    Optional<AbordajeDto> buscar(long id);
}
