-- Consultas para explorar TroleTrace en pgAdmin 4 (Query Tool sobre la base "troletrace").

-- 1. Tablas y cuántos registros tiene cada una
SELECT 'parada' AS tabla, COUNT(*) FROM parada UNION ALL
SELECT 'ruta', COUNT(*) FROM ruta UNION ALL
SELECT 'unidad', COUNT(*) FROM unidad UNION ALL
SELECT 'afluencia', COUNT(*) FROM afluencia UNION ALL
SELECT 'alerta', COUNT(*) FROM alerta UNION ALL
SELECT 'lectura_clima', COUNT(*) FROM lectura_clima UNION ALL
SELECT 'simulacion', COUNT(*) FROM simulacion UNION ALL
SELECT 'actividad', COUNT(*) FROM actividad UNION ALL
SELECT 'usuario', COUNT(*) FROM usuario;

-- 2. Paradas en orden de norte a sur con su kilometraje
SELECT orden, codigo, nombre, tipo, sector, km_desde_labrador, capacidad FROM parada ORDER BY orden;

-- 3. Promedio de personas esperando por parada y hora (hora de Quito)
SELECT p.nombre, EXTRACT(HOUR FROM a.registrado_en AT TIME ZONE 'America/Guayaquil') AS hora,
       ROUND(AVG(a.personas_espera)) AS personas, ROUND(AVG(a.personas_espera) * 100.0 / p.capacidad) AS ocupacion_pct
FROM afluencia a JOIN parada p ON p.id = a.parada_id
GROUP BY p.nombre, p.orden, hora, p.capacidad ORDER BY p.orden, hora;

-- 4. Las 10 lecturas más críticas
SELECT p.nombre, a.registrado_en AT TIME ZONE 'America/Guayaquil' AS hora_quito, a.personas_espera,
       ROUND(a.personas_espera * 100.0 / p.capacidad) AS ocupacion_pct, a.fuente
FROM afluencia a JOIN parada p ON p.id = a.parada_id ORDER BY ocupacion_pct DESC LIMIT 10;

-- 5. Registros por fuente (SIMULACION, SOAP, API_EXTERNA, MANUAL)
SELECT fuente, COUNT(*) FROM afluencia GROUP BY fuente;

-- 6. Alertas pendientes
SELECT al.id, p.nombre, al.nivel, al.ocupacion_pct, al.mensaje FROM alerta al JOIN parada p ON p.id = al.parada_id WHERE NOT al.atendida ORDER BY al.ocupacion_pct DESC;

-- 7. Historial de migraciones de Flyway
SELECT installed_rank, version, description, success FROM flyway_schema_history ORDER BY installed_rank;
