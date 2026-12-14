package edu.uio.troletrace.shared.enums;

/** Origen de un registro de afluencia (columna afluencia.fuente). */
public enum FuenteDato {
    /** Ingresado en el CRUD por un operador. */
    MANUAL,
    /** Enviado al servicio SOAP /ws/afluencia (torniquetes, contadores de la parada). */
    SOAP,
    /** Traído por REST desde la API externa de sensores de conteo. */
    API_EXTERNA,
    /** Generado por el motor de simulación. */
    SIMULACION,
    /** Modelo de demanda calibrado con cifras oficiales (prueba de estrés con datos válidos). */
    MODELO
}
