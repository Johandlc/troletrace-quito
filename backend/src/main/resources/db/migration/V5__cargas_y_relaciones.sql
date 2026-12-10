-- =====================================================================
--  V5 · Todo conectado con llaves foráneas + registro de cargas de datos
--
--  Nuevas tablas
--    carga_datos  : cada carga masiva (simulación SOAP de 2 000 a 100 000, SOAP por lotes, CSV…)
--                   con cuántos registros se pidieron, guardaron y rechazaron, y su estado.
--    carga_error  : un renglón por registro rechazado (fila, parada, código y motivo).
--
--  Nuevas llaves foráneas
--    afluencia.carga_id         → carga_datos   (de qué carga vino el registro; borrar la carga borra sus datos)
--    afluencia.lectura_clima_id → lectura_clima (clima de Quito cuando se registró)
--    alerta.afluencia_id        → afluencia     (qué lectura disparó la alerta)
--    alerta.carga_id            → carga_datos
--    actividad.usuario_id       → usuario       (quién hizo el cambio; lo llena un trigger a partir del username)
--    carga_datos.usuario_id     → usuario       (quién lanzó la carga)
--    carga_error.carga_id       → carga_datos,  carga_error.parada_id → parada
-- =====================================================================

CREATE TABLE carga_datos (
    id                  BIGSERIAL PRIMARY KEY,
    tipo                VARCHAR(16)  NOT NULL CHECK (tipo IN ('SOAP_SIMULADO', 'SOAP', 'CSV', 'SENSORES')),
    solicitados         INTEGER      NOT NULL CHECK (solicitados BETWEEN 1 AND 100000),
    procesados          INTEGER      NOT NULL DEFAULT 0,
    guardados           INTEGER      NOT NULL DEFAULT 0,
    rechazados          INTEGER      NOT NULL DEFAULT 0,
    porcentaje_errores  INTEGER      NOT NULL DEFAULT 0 CHECK (porcentaje_errores BETWEEN 0 AND 50),
    estado              VARCHAR(12)  NOT NULL CHECK (estado IN ('EN_PROCESO', 'COMPLETADA', 'CON_ERRORES', 'FALLIDA')),
    mensaje             VARCHAR(500),
    duracion_ms         BIGINT,
    usuario_id          BIGINT REFERENCES usuario (id) ON DELETE SET NULL,
    iniciado_en         TIMESTAMP WITH TIME ZONE NOT NULL,
    terminado_en        TIMESTAMP WITH TIME ZONE,
    creado_en           TIMESTAMP WITH TIME ZONE,
    actualizado_en      TIMESTAMP WITH TIME ZONE,
    CONSTRAINT ck_carga_cuentas CHECK (guardados + rechazados <= procesados AND procesados <= solicitados)
);
CREATE INDEX ix_carga_fecha ON carga_datos (iniciado_en DESC);
COMMENT ON TABLE carga_datos IS 'Cargas masivas de afluencia (SOAP simulado, SOAP por lotes, CSV) con su resultado.';

CREATE TABLE carga_error (
    id             BIGSERIAL PRIMARY KEY,
    carga_id       BIGINT       NOT NULL REFERENCES carga_datos (id) ON DELETE CASCADE,
    fila           INTEGER      NOT NULL,
    codigo_parada  VARCHAR(20),
    parada_id      BIGINT REFERENCES parada (id) ON DELETE SET NULL,
    codigo         VARCHAR(40)  NOT NULL,
    mensaje        VARCHAR(300) NOT NULL,
    creado_en      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX ix_carga_error_carga ON carga_error (carga_id, fila);
COMMENT ON TABLE carga_error IS 'Registros rechazados de una carga y el motivo (parada inexistente, fuera de rango, fecha futura…).';

ALTER TABLE afluencia
    ADD COLUMN carga_id BIGINT REFERENCES carga_datos (id) ON DELETE CASCADE,
    ADD COLUMN lectura_clima_id BIGINT REFERENCES lectura_clima (id) ON DELETE SET NULL;
CREATE INDEX ix_afluencia_carga ON afluencia (carga_id);

ALTER TABLE alerta
    ADD COLUMN afluencia_id BIGINT REFERENCES afluencia (id) ON DELETE SET NULL,
    ADD COLUMN carga_id BIGINT REFERENCES carga_datos (id) ON DELETE CASCADE;
CREATE INDEX ix_alerta_carga ON alerta (carga_id);

-- Auditoría conectada al usuario: el username se conserva (histórico) y usuario_id se llena solo.
ALTER TABLE actividad ADD COLUMN usuario_id BIGINT REFERENCES usuario (id) ON DELETE SET NULL;
UPDATE actividad a SET usuario_id = u.id FROM usuario u WHERE lower(u.username) = lower(a.usuario);

CREATE OR REPLACE FUNCTION fn_actividad_usuario() RETURNS trigger AS $$
BEGIN
    IF NEW.usuario_id IS NULL AND NEW.usuario IS NOT NULL THEN
        SELECT id INTO NEW.usuario_id FROM usuario WHERE lower(username) = lower(NEW.usuario);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tg_actividad_usuario BEFORE INSERT OR UPDATE OF usuario ON actividad
    FOR EACH ROW EXECUTE FUNCTION fn_actividad_usuario();
