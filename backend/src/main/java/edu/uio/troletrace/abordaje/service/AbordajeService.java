package edu.uio.troletrace.abordaje.service;

import edu.uio.troletrace.abordaje.dto.AbordajeDto;
import edu.uio.troletrace.abordaje.dto.AbordajeRequest;
import edu.uio.troletrace.shared.response.Pagina;

/** Operación de negocio: una unidad recoge y deja pasajeros en una parada (todo o nada). */
public interface AbordajeService {

    AbordajeDto registrar(AbordajeRequest r, Long usuarioId);

    Pagina<AbordajeDto> listar(Long unidadId, int pagina, int tamano);

    AbordajeDto obtener(long id);
}
