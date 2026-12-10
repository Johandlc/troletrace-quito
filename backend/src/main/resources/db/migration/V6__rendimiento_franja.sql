-- Rendimiento bajo carga (prueba de sobrecarga del 10/12/2026): /movilidad/estado y /recomendacion recorrían toda la
-- tabla afluencia en cada petición para sacar el promedio de la franja horaria (±20 min). Con 500 usuarios y
-- 120 000 registros PostgreSQL llegó a 386 % de CPU. Ahora el minuto del día (hora de Quito) se guarda en una
-- columna calculada por la base e indexada, y la consulta sólo lee las filas de esa franja.
ALTER TABLE afluencia
    ADD COLUMN minuto_quito SMALLINT GENERATED ALWAYS AS (
        (EXTRACT(HOUR FROM (registrado_en AT TIME ZONE 'America/Guayaquil')) * 60
       + EXTRACT(MINUTE FROM (registrado_en AT TIME ZONE 'America/Guayaquil')))::SMALLINT) STORED;

CREATE INDEX ix_afluencia_minuto ON afluencia (minuto_quito) INCLUDE (parada_id, personas_espera, fuente, registrado_en);

-- Mapa de calor: promedio por parada y hora sin recorrer la tabla dos veces.
CREATE INDEX ix_afluencia_parada_minuto ON afluencia (parada_id, minuto_quito) INCLUDE (personas_espera);

ANALYZE afluencia;
