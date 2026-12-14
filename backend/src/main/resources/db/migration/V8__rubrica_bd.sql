-- =====================================================================
--  V8 · Base de datos según la rúbrica del proyecto
--
--  1. Claves primarias BIGINT GENERATED ALWAYS AS IDENTITY en todas las tablas (antes BIGSERIAL / VARCHAR).
--  2. UNIQUE en la clave natural de una lectura: (parada, fecha y hora, fuente). Las cargas usan
--     INSERT … ON CONFLICT DO NOTHING contra esta restricción y cuentan los duplicados sin detenerse.
--  3. Dinero en NUMERIC(10,2): tarifa de cada ruta (USD 0,35 en el Trolebús) y lo cobrado en cada abordaje.
--  4. Tabla abordaje: la operación transaccional del negocio (una unidad recoge pasajeros en una parada).
--  5. carga_datos guarda quién envió (sistema externo), el tamaño de lote, los lotes y los duplicados.
--  6. Índices en todas las llaves foráneas que no tenían uno.
-- =====================================================================

-- 1) IDENTITY en lugar de BIGSERIAL ----------------------------------------------------------------
DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['parada', 'ruta', 'unidad', 'simulacion', 'afluencia', 'alerta', 'lectura_clima', 'usuario',
                             'parada_favorita', 'aviso', 'carga_datos', 'carga_error'] LOOP
        EXECUTE format('ALTER TABLE %I ALTER COLUMN id DROP DEFAULT', t);
        EXECUTE format('DROP SEQUENCE IF EXISTS %I', t || '_id_seq');
        EXECUTE format('ALTER TABLE %I ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY', t);
        EXECUTE format('SELECT setval(pg_get_serial_sequence(%L, ''id''), COALESCE((SELECT MAX(id) FROM %I), 0) + 1, false)', t, t);
    END LOOP;
END $$;

-- actividad tenía un id de texto ("A-…"): pasa a BIGINT IDENTITY como las demás
ALTER TABLE actividad DROP CONSTRAINT actividad_pkey;
ALTER TABLE actividad RENAME COLUMN id TO id_texto;
ALTER TABLE actividad ADD COLUMN id BIGINT GENERATED ALWAYS AS IDENTITY;
ALTER TABLE actividad DROP COLUMN id_texto;
ALTER TABLE actividad ADD CONSTRAINT actividad_pkey PRIMARY KEY (id);

-- 2) Una lectura por parada, fecha y hora y fuente -------------------------------------------------
DELETE FROM afluencia a USING afluencia b
WHERE a.parada_id = b.parada_id AND a.registrado_en = b.registrado_en AND a.fuente = b.fuente AND a.id > b.id;
ALTER TABLE afluencia ADD CONSTRAINT uq_afluencia_lectura UNIQUE (parada_id, registrado_en, fuente);

-- 3) Dinero: tarifa de la ruta ----------------------------------------------------------------------
ALTER TABLE ruta ADD COLUMN tarifa NUMERIC(10, 2) NOT NULL DEFAULT 0.35
    CONSTRAINT ck_ruta_tarifa CHECK (tarifa >= 0 AND tarifa <= 10);
COMMENT ON COLUMN ruta.tarifa IS 'Pasaje en USD (Trolebús: 0,35).';

-- la ocupación de una unidad nunca supera su capacidad (la operación de abordaje lo usa como última barrera)
UPDATE unidad SET ocupacion = capacidad WHERE ocupacion > capacidad;
ALTER TABLE unidad ADD CONSTRAINT ck_unidad_ocupacion CHECK (ocupacion <= capacidad);

-- 4) Abordaje: unidad + afluencia + (alerta) en una sola transacción --------------------------------
CREATE TABLE abordaje (
    id                BIGINT        GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    unidad_id         BIGINT        NOT NULL REFERENCES unidad (id) ON DELETE CASCADE,
    parada_id         BIGINT        NOT NULL REFERENCES parada (id) ON DELETE CASCADE,
    afluencia_id      BIGINT        REFERENCES afluencia (id) ON DELETE SET NULL,
    usuario_id        BIGINT        REFERENCES usuario (id) ON DELETE SET NULL,
    suben             INTEGER       NOT NULL CHECK (suben BETWEEN 0 AND 300),
    bajan             INTEGER       NOT NULL CHECK (bajan BETWEEN 0 AND 300),
    quedan_esperando  INTEGER       NOT NULL CHECK (quedan_esperando BETWEEN 0 AND 5000),
    ocupacion_antes   INTEGER       NOT NULL CHECK (ocupacion_antes >= 0),
    ocupacion_despues INTEGER       NOT NULL CHECK (ocupacion_despues >= 0),
    tarifa_cobrada    NUMERIC(10, 2) NOT NULL CHECK (tarifa_cobrada >= 0),
    sentido           VARCHAR(2)    NOT NULL CHECK (sentido IN ('SN', 'NS')),
    registrado_en     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    CONSTRAINT ck_abordaje_ocupacion CHECK (ocupacion_despues = ocupacion_antes - bajan + suben)
);
CREATE INDEX ix_abordaje_unidad ON abordaje (unidad_id);
CREATE INDEX ix_abordaje_parada ON abordaje (parada_id);
CREATE INDEX ix_abordaje_afluencia ON abordaje (afluencia_id);
CREATE INDEX ix_abordaje_usuario ON abordaje (usuario_id);
CREATE INDEX ix_abordaje_fecha ON abordaje (registrado_en DESC);
COMMENT ON TABLE abordaje IS 'Una unidad recoge y deja pasajeros en una parada: actualiza la unidad, la afluencia y cobra el pasaje en una transacción.';

-- 5) Sistemas externos (SOAP) y sus cargas --------------------------------------------------------
-- Cada sistema que envía datos por SOAP tiene una credencial: la clave se guarda con BCrypt, nunca en texto.
CREATE TABLE sistema_externo (
    id          BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo      VARCHAR(40)  NOT NULL CONSTRAINT uq_sistema_externo_codigo UNIQUE
                             CONSTRAINT ck_sistema_externo_codigo CHECK (codigo ~ '^[A-Z0-9][A-Z0-9_-]{2,39}$'),
    nombre      VARCHAR(120) NOT NULL,
    clave_hash  VARCHAR(100) NOT NULL,
    activo      BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
COMMENT ON TABLE sistema_externo IS 'Sistemas que envían cargas por SOAP; su credencial viaja en la cabecera del sobre.';

ALTER TABLE carga_datos
    ADD COLUMN duplicados      INTEGER     NOT NULL DEFAULT 0 CHECK (duplicados >= 0),
    ADD COLUMN sistema_externo_id BIGINT   REFERENCES sistema_externo (id) ON DELETE SET NULL,
    ADD COLUMN archivo         VARCHAR(120),
    ADD COLUMN tamano_lote     INTEGER     CHECK (tamano_lote BETWEEN 1 AND 5000),
    ADD COLUMN lotes           INTEGER     NOT NULL DEFAULT 0 CHECK (lotes >= 0);
ALTER TABLE carga_datos DROP CONSTRAINT ck_carga_cuentas;
ALTER TABLE carga_datos ADD CONSTRAINT ck_carga_cuentas
    CHECK (guardados + duplicados + rechazados <= procesados AND procesados <= solicitados);
ALTER TABLE carga_datos DROP CONSTRAINT carga_datos_solicitados_check;
ALTER TABLE carga_datos ADD CONSTRAINT carga_datos_solicitados_check CHECK (solicitados BETWEEN 1 AND 1000000);
CREATE INDEX ix_carga_sistema ON carga_datos (sistema_externo_id);

-- 6) Índices en las llaves foráneas que no tenían ---------------------------------------------------
CREATE INDEX IF NOT EXISTS ix_actividad_usuario      ON actividad (usuario_id);
CREATE INDEX IF NOT EXISTS ix_afluencia_clima        ON afluencia (lectura_clima_id);
CREATE INDEX IF NOT EXISTS ix_alerta_afluencia       ON alerta (afluencia_id);
CREATE INDEX IF NOT EXISTS ix_alerta_parada          ON alerta (parada_id);
CREATE INDEX IF NOT EXISTS ix_aviso_parada           ON aviso (parada_id);
CREATE INDEX IF NOT EXISTS ix_carga_usuario          ON carga_datos (usuario_id);
CREATE INDEX IF NOT EXISTS ix_carga_error_parada     ON carga_error (parada_id);
CREATE INDEX IF NOT EXISTS ix_favorita_parada        ON parada_favorita (parada_id);
CREATE INDEX IF NOT EXISTS ix_ruta_origen            ON ruta (parada_origen_id);
CREATE INDEX IF NOT EXISTS ix_ruta_destino           ON ruta (parada_destino_id);
CREATE INDEX IF NOT EXISTS ix_unidad_parada_actual   ON unidad (parada_actual_id);
CREATE INDEX IF NOT EXISTS ix_unidad_ruta            ON unidad (ruta_id);

-- prueba_estres usaba carga_id como PK (1 a 1): ahora tiene su propio id IDENTITY y carga_id queda UNIQUE
ALTER TABLE prueba_estres DROP CONSTRAINT prueba_estres_pkey;
ALTER TABLE prueba_estres ADD COLUMN id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY;
ALTER TABLE prueba_estres ADD CONSTRAINT uq_prueba_estres_carga UNIQUE (carga_id);
