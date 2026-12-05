-- =====================================================================
--  TroleTrace CRM — esquema PostgreSQL (Flyway V1)
--  Todas las tablas tienen CRUD en la API REST (/api/v1/...) y en la UI (Administración).
-- =====================================================================

-- Paradas y estaciones del corredor Trolebús (orden 1 = El Labrador, norte)
CREATE TABLE parada (
    id                BIGSERIAL PRIMARY KEY,
    codigo            VARCHAR(12)  NOT NULL UNIQUE,
    nombre            VARCHAR(80)  NOT NULL,
    tipo              VARCHAR(12)  NOT NULL CHECK (tipo IN ('TERMINAL', 'ESTACION', 'PARADA')),
    orden             INTEGER      NOT NULL,
    latitud           DOUBLE PRECISION NOT NULL,
    longitud          DOUBLE PRECISION NOT NULL,
    km_desde_labrador DOUBLE PRECISION NOT NULL DEFAULT 0,
    capacidad         INTEGER      NOT NULL CHECK (capacidad > 0),
    sector            VARCHAR(10)  NOT NULL CHECK (sector IN ('NORTE', 'CENTRO', 'SUR')),
    conexiones        VARCHAR(160),
    activa            BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en         TIMESTAMP WITH TIME ZONE,
    actualizado_en    TIMESTAMP WITH TIME ZONE
);
CREATE INDEX ix_parada_orden ON parada (orden);

-- Circuitos del Trolebús (C1, C2, C4, C6…): tramo del corredor entre dos paradas
CREATE TABLE ruta (
    id                BIGSERIAL PRIMARY KEY,
    codigo            VARCHAR(10)  NOT NULL UNIQUE,
    nombre            VARCHAR(80)  NOT NULL,
    descripcion       VARCHAR(250),
    parada_origen_id  BIGINT       NOT NULL REFERENCES parada (id),
    parada_destino_id BIGINT       NOT NULL REFERENCES parada (id),
    color             VARCHAR(9)   NOT NULL DEFAULT '#00205B',
    frecuencia_min    INTEGER      NOT NULL CHECK (frecuencia_min BETWEEN 1 AND 120),
    hora_inicio       TIME         NOT NULL,
    hora_fin          TIME         NOT NULL,
    velocidad_kmh     DOUBLE PRECISION NOT NULL DEFAULT 25,
    activa            BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en         TIMESTAMP WITH TIME ZONE,
    actualizado_en    TIMESTAMP WITH TIME ZONE
);

-- Unidades (trolebuses / buses eléctricos)
CREATE TABLE unidad (
    id                BIGSERIAL PRIMARY KEY,
    codigo            VARCHAR(12)  NOT NULL UNIQUE,
    modelo            VARCHAR(80)  NOT NULL,
    capacidad         INTEGER      NOT NULL CHECK (capacidad > 0),
    estado            VARCHAR(16)  NOT NULL CHECK (estado IN ('OPERATIVA', 'MANTENIMIENTO', 'FUERA_SERVICIO')),
    ruta_id           BIGINT REFERENCES ruta (id) ON DELETE SET NULL,
    parada_actual_id  BIGINT REFERENCES parada (id) ON DELETE SET NULL,
    ocupacion         INTEGER      NOT NULL DEFAULT 0 CHECK (ocupacion >= 0),
    anio              INTEGER,
    creado_en         TIMESTAMP WITH TIME ZONE,
    actualizado_en    TIMESTAMP WITH TIME ZONE
);

-- Lotes de simulación (cada lote genera N registros de afluencia)
CREATE TABLE simulacion (
    id                  BIGSERIAL PRIMARY KEY,
    nombre              VARCHAR(100) NOT NULL,
    cantidad            INTEGER      NOT NULL CHECK (cantidad BETWEEN 1 AND 200000),
    semilla             BIGINT       NOT NULL,
    fecha_base          DATE         NOT NULL,
    factor_lluvia       DOUBLE PRECISION NOT NULL DEFAULT 1.00,
    estado              VARCHAR(12)  NOT NULL CHECK (estado IN ('PENDIENTE', 'COMPLETADA', 'FALLIDA')),
    registros_generados INTEGER      NOT NULL DEFAULT 0,
    duracion_ms         BIGINT,
    creado_en           TIMESTAMP WITH TIME ZONE,
    actualizado_en      TIMESTAMP WITH TIME ZONE
);

-- Afluencia: personas esperando en la parada en un instante (núcleo de datos)
CREATE TABLE afluencia (
    id               BIGSERIAL PRIMARY KEY,
    parada_id        BIGINT       NOT NULL REFERENCES parada (id) ON DELETE CASCADE,
    registrado_en    TIMESTAMP WITH TIME ZONE NOT NULL,
    personas_espera  INTEGER      NOT NULL CHECK (personas_espera >= 0),
    ingresos         INTEGER      NOT NULL DEFAULT 0 CHECK (ingresos >= 0),
    salidas          INTEGER      NOT NULL DEFAULT 0 CHECK (salidas >= 0),
    sentido          VARCHAR(2)   NOT NULL CHECK (sentido IN ('SN', 'NS')),
    fuente           VARCHAR(12)  NOT NULL CHECK (fuente IN ('MANUAL', 'SOAP', 'API_EXTERNA', 'SIMULACION')),
    simulacion_id    BIGINT REFERENCES simulacion (id) ON DELETE CASCADE,
    creado_en        TIMESTAMP WITH TIME ZONE,
    actualizado_en   TIMESTAMP WITH TIME ZONE
);
CREATE INDEX ix_afluencia_parada_fecha ON afluencia (parada_id, registrado_en DESC);
CREATE INDEX ix_afluencia_fecha ON afluencia (registrado_en);
CREATE INDEX ix_afluencia_simulacion ON afluencia (simulacion_id);

-- Alertas de congestión por parada
CREATE TABLE alerta (
    id              BIGSERIAL PRIMARY KEY,
    parada_id       BIGINT       NOT NULL REFERENCES parada (id) ON DELETE CASCADE,
    nivel           VARCHAR(8)   NOT NULL CHECK (nivel IN ('INFO', 'MEDIA', 'ALTA', 'CRITICA')),
    mensaje         VARCHAR(300) NOT NULL,
    ocupacion_pct   INTEGER,
    atendida        BOOLEAN      NOT NULL DEFAULT FALSE,
    atendida_en     TIMESTAMP WITH TIME ZONE,
    creado_en       TIMESTAMP WITH TIME ZONE,
    actualizado_en  TIMESTAMP WITH TIME ZONE
);
CREATE INDEX ix_alerta_pendiente ON alerta (atendida, creado_en DESC);

-- Clima de Quito traído de la API externa Open-Meteo (la lluvia aumenta la espera)
CREATE TABLE lectura_clima (
    id                   BIGSERIAL PRIMARY KEY,
    registrado_en        TIMESTAMP WITH TIME ZONE NOT NULL,
    temperatura          DOUBLE PRECISION,
    precipitacion        DOUBLE PRECISION,
    probabilidad_lluvia  INTEGER,
    codigo_tiempo        INTEGER,
    descripcion          VARCHAR(60),
    fuente               VARCHAR(40)  NOT NULL DEFAULT 'Open-Meteo',
    creado_en            TIMESTAMP WITH TIME ZONE,
    actualizado_en       TIMESTAMP WITH TIME ZONE
);
CREATE INDEX ix_clima_fecha ON lectura_clima (registrado_en DESC);

-- Auditoría: cada cambio queda registrado con su usuario
CREATE TABLE actividad (
    id      VARCHAR(20) PRIMARY KEY,
    fecha   TIMESTAMP WITH TIME ZONE NOT NULL,
    texto   VARCHAR(400) NOT NULL,
    tono    VARCHAR(10)  NOT NULL,
    usuario VARCHAR(40)
);
CREATE INDEX ix_actividad_fecha ON actividad (fecha DESC);

-- Usuarios del CRM (BCrypt, nunca la clave)
CREATE TABLE usuario (
    id                BIGSERIAL PRIMARY KEY,
    username          VARCHAR(40)  NOT NULL,
    password_hash     VARCHAR(100) NOT NULL,
    nombre_completo   VARCHAR(120) NOT NULL,
    correo            VARCHAR(120),
    rol               VARCHAR(20)  NOT NULL CHECK (rol IN ('ADMIN', 'OPERADOR', 'LECTOR')),
    activo            BOOLEAN      NOT NULL DEFAULT TRUE,
    intentos_fallidos INTEGER      NOT NULL DEFAULT 0,
    bloqueado_hasta   TIMESTAMP WITH TIME ZONE,
    ultimo_acceso     TIMESTAMP WITH TIME ZONE,
    creado_en         TIMESTAMP WITH TIME ZONE,
    actualizado_en    TIMESTAMP WITH TIME ZONE
);
CREATE UNIQUE INDEX uq_usuario_username ON usuario (LOWER(username));
CREATE UNIQUE INDEX uq_usuario_correo ON usuario (LOWER(correo)) WHERE correo IS NOT NULL;
