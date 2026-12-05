-- =====================================================================
--  V4 · Paradas favoritas y avisos de cada usuario (antes vivían en el navegador).
--  Ambas tablas tienen CRUD: el usuario gestiona las suyas y el ADMIN ve todas.
-- =====================================================================
CREATE TABLE parada_favorita (
    id              BIGSERIAL PRIMARY KEY,
    usuario_id      BIGINT NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    parada_id       BIGINT NOT NULL REFERENCES parada (id) ON DELETE CASCADE,
    alias           VARCHAR(40),
    creado_en       TIMESTAMP WITH TIME ZONE,
    actualizado_en  TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uq_favorita UNIQUE (usuario_id, parada_id)
);
COMMENT ON TABLE parada_favorita IS 'Paradas que cada usuario marcó con estrella; el Inicio muestra su estado actual.';

-- "Avísame cuando mi parada esté por debajo de X % de ocupación"
CREATE TABLE aviso (
    id              BIGSERIAL PRIMARY KEY,
    usuario_id      BIGINT  NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    parada_id       BIGINT  NOT NULL REFERENCES parada (id) ON DELETE CASCADE,
    umbral_pct      INTEGER NOT NULL CHECK (umbral_pct BETWEEN 5 AND 150),
    hora_desde      VARCHAR(5),
    hora_hasta      VARCHAR(5),
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    ultimo_envio    TIMESTAMP WITH TIME ZONE,
    creado_en       TIMESTAMP WITH TIME ZONE,
    actualizado_en  TIMESTAMP WITH TIME ZONE
);
CREATE INDEX ix_aviso_usuario ON aviso (usuario_id);
COMMENT ON TABLE aviso IS 'Aviso al usuario cuando la ocupación de una parada baja del umbral (en su franja horaria).';
