package edu.uio.troletrace.usuario.service;

import edu.uio.troletrace.usuario.dto.SesionResponse;
import edu.uio.troletrace.usuario.model.UsuarioAutenticado;

/** Resultado de un login correcto: el principal para la sesión y la respuesta para el frontend. */
public record ResultadoAutenticacion(UsuarioAutenticado principal, SesionResponse sesion) {
}
