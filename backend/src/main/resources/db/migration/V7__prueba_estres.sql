-- =====================================================================
--  V7 · Prueba de estrés con datos válidos
--
--  Una prueba de estrés manda 2 000, 5 000 o 10 000 lecturas de afluencia, una por petición HTTP y con
--  varias peticiones a la vez, por la API REST real (sesión, CSRF, validación y PostgreSQL).
--  Las lecturas no son "simuladas con errores": salen de un modelo de demanda calibrado con cifras oficiales
--  (viajes diarios del Trolebús por tipo de día y horario de operación del circuito C1) y cumplen todas
--  las reglas, así que se guardan como datos válidos con fuente MODELO y alimentan reportes y recomendaciones.
--
--  · carga_datos.tipo admite 'ESTRES'   (la prueba es una carga más: sus lecturas cuelgan de ella por FK).
--  · afluencia.fuente admite 'MODELO'   (lecturas del modelo de demanda calibrado).
--  · prueba_estres (1 a 1 con carga_datos): métricas de rendimiento medidas por el cliente y el servidor.
-- =====================================================================

ALTER TABLE carga_datos DROP CONSTRAINT carga_datos_tipo_check;
ALTER TABLE carga_datos ADD CONSTRAINT carga_datos_tipo_check
    CHECK (tipo IN ('SOAP_SIMULADO', 'SOAP', 'CSV', 'SENSORES', 'ESTRES'));

ALTER TABLE afluencia DROP CONSTRAINT afluencia_fuente_check;
ALTER TABLE afluencia ADD CONSTRAINT afluencia_fuente_check
    CHECK (fuente IN ('MANUAL', 'SOAP', 'API_EXTERNA', 'SIMULACION', 'MODELO'));

CREATE TABLE prueba_estres (
    carga_id              BIGINT        PRIMARY KEY REFERENCES carga_datos (id) ON DELETE CASCADE,
    concurrencia          INTEGER       NOT NULL CHECK (concurrencia BETWEEN 1 AND 100),
    peticiones_ok         INTEGER,
    peticiones_fallidas   INTEGER,
    duracion_ms           BIGINT,
    peticiones_por_seg    NUMERIC(10, 2),
    latencia_promedio_ms  NUMERIC(10, 2),
    latencia_p50_ms       NUMERIC(10, 2),
    latencia_p95_ms       NUMERIC(10, 2),
    latencia_p99_ms       NUMERIC(10, 2),
    latencia_max_ms       NUMERIC(10, 2),
    servidor_promedio_ms  NUMERIC(10, 3),
    errores_http          VARCHAR(300),
    verificados_bd        INTEGER,
    dias_cubiertos        INTEGER,
    paradas_cubiertas     INTEGER,
    creado_en             TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
COMMENT ON TABLE prueba_estres IS 'Métricas de cada prueba de estrés (latencias, peticiones por segundo, verificación en la base).';
