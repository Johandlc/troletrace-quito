-- =====================================================================
--  Semilla de TroleTrace: al menos 5 registros en cada tabla (además de las 35 paradas, rutas y 46 unidades de V2).
--  Se carga DESPUÉS del esquema. Las llaves foráneas se buscan por su clave natural (código de parada, usuario…),
--  así no dependen de qué id asignó IDENTITY.
--  Cuentas de pasajero de la semilla: clave "Trole2026" (guardada con BCrypt).
--  El administrador NO está aquí: lo crea la aplicación al arrancar con TROLETRACE_ADMIN_USER / TROLETRACE_ADMIN_PASSWORD,
--  y el sistema externo EPMTPQ-CONTADORES con TROLETRACE_SOAP_CLAVE.
-- =====================================================================

-- Ruta adicional: expreso escolar (servicio real del Trolebús en horario de entrada a clases)
INSERT INTO ruta (codigo, nombre, descripcion, parada_origen_id, parada_destino_id, color, frecuencia_min, hora_inicio, hora_fin, velocidad_kmh, activa, tarifa, creado_en, actualizado_en)
VALUES ('E1', 'Expreso escolar El Recreo – La Y', 'Sólo estudiantes, en el horario de entrada a clases',
        (SELECT id FROM parada WHERE codigo = 'TR-22'), (SELECT id FROM parada WHERE codigo = 'TR-03'), '#1F7A4D', 10, '06:00', '08:00', 28, TRUE, 0.10, now(), now());

INSERT INTO usuario (username, password_hash, nombre_completo, correo, rol, activo, intentos_fallidos, creado_en, actualizado_en) VALUES
  ('mquishpe',  '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'María Quishpe',   'mquishpe@example.com',  'USUARIO', TRUE,  0, now(), now()),
  ('jandrango', '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'José Andrango',   'jandrango@example.com', 'USUARIO', TRUE,  0, now(), now()),
  ('lsimbana',  '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'Lucía Simbaña',   'lsimbana@example.com',  'USUARIO', TRUE,  0, now(), now()),
  ('dcaiza',    '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'Diego Caiza',     NULL,                    'USUARIO', TRUE,  0, now(), now()),
  ('ptoapanta', '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'Paola Toapanta',  'ptoapanta@example.com', 'USUARIO', FALSE, 0, now(), now());

INSERT INTO sistema_externo (codigo, nombre, clave_hash, activo) VALUES
  ('CONTABUS-NORTE',      'ContaBus · contadores del tramo norte',        '{bcrypt}$2b$10$Z2eZnIOYVWSNcN.IkR2IgOFDoW0DaD45pVcFuLajrRbHe.JdzCA9K', TRUE),
  ('CONTABUS-SUR',        'ContaBus · contadores del tramo sur',          '{bcrypt}$2b$10$wujB6cD2XOJZzxJ45xx1DeQs0mummA3hDeUnDqs1hp4gkWORNHAg.', TRUE),
  ('TORNIQUETES-RECAUDO', 'Torniquetes del sistema de recaudo',           '{bcrypt}$2b$10$mbCedS1m9cYjow6Y2tBNeOWGI52vJ94S527k8bz.zZqvQ1./lTjla', TRUE),
  ('SENSORES-IOT',        'Sensores de ocupación en andenes',             '{bcrypt}$2b$10$qC4EG6SKZTcpjLp1/6Qk7ulGrIJCsR.i9PsCeXmWZHIvOxQd7nw1m', TRUE),
  ('PRUEBAS-QA',          'Ambiente de pruebas del proveedor (inactivo)', '{bcrypt}$2b$10$agnIigX9YVFXqisqTyH.y.3Lk/gCPlCdy2Dygc/VC5JS30qa3NVxy', FALSE);

INSERT INTO lectura_clima (registrado_en, temperatura, precipitacion, probabilidad_lluvia, codigo_tiempo, descripcion, fuente, creado_en, actualizado_en) VALUES
  ('2026-12-01 07:00-05', 11.2, 0.0, 10, 1,  'Mayormente despejado', 'Open-Meteo', now(), now()),
  ('2026-12-01 13:00-05', 18.4, 0.0, 25, 2,  'Parcialmente nublado', 'Open-Meteo', now(), now()),
  ('2026-12-01 17:00-05', 14.9, 2.3, 80, 61, 'Lluvia ligera',        'Open-Meteo', now(), now()),
  ('2026-12-02 07:00-05', 10.8, 0.4, 55, 51, 'Llovizna',             'Open-Meteo', now(), now()),
  ('2026-12-02 18:00-05', 13.6, 4.1, 90, 63, 'Lluvia moderada',      'Open-Meteo', now(), now());

INSERT INTO simulacion (nombre, cantidad, semilla, fecha_base, factor_lluvia, estado, registros_generados, duracion_ms, creado_en, actualizado_en) VALUES
  ('Día laborable seco',           10000, 20261201, '2026-12-01', 1.00, 'COMPLETADA', 10000, 812,  now(), now()),
  ('Día laborable con lluvia',     10000, 20261202, '2026-12-02', 1.25, 'COMPLETADA', 10000, 790,  now(), now()),
  ('Sábado',                        5000, 20261205, '2026-12-05', 1.00, 'COMPLETADA',  5000, 402,  now(), now()),
  ('Domingo',                       2000, 20261206, '2026-12-06', 1.00, 'COMPLETADA',  2000, 188,  now(), now()),
  ('Feriado (pendiente)',          10000, 20261225, '2026-12-25', 1.00, 'PENDIENTE',      0, NULL, now(), now());

INSERT INTO afluencia (parada_id, registrado_en, personas_espera, ingresos, salidas, sentido, fuente, lectura_clima_id, creado_en, actualizado_en) VALUES
  ((SELECT id FROM parada WHERE codigo = 'TR-35'), '2026-12-01 07:10-05', 520, 310, 40,  'SN', 'MANUAL', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-01 07:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-28'), '2026-12-01 07:15-05', 240, 150, 20,  'SN', 'MANUAL', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-01 07:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-22'), '2026-12-01 07:20-05', 610, 380, 95,  'SN', 'MANUAL', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-01 07:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-11'), '2026-12-01 13:05-05', 90,  70,  60,  'NS', 'MANUAL', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-01 13:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-15'), '2026-12-01 13:10-05', 140, 95,  80,  'NS', 'MANUAL', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-01 13:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-01'), '2026-12-01 17:40-05', 930, 520, 210, 'NS', 'MANUAL', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-01 17:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-03'), '2026-12-01 17:45-05', 300, 180, 60,  'NS', 'MANUAL', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-01 17:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-08'), '2026-12-02 07:30-05', 210, 130, 110, 'SN', 'SOAP',   (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-02 07:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-12'), '2026-12-02 18:10-05', 260, 160, 90,  'NS', 'API_EXTERNA', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-02 18:00-05'), now(), now()),
  ((SELECT id FROM parada WHERE codigo = 'TR-32'), '2026-12-02 18:20-05', 450, 260, 70,  'NS', 'API_EXTERNA', (SELECT id FROM lectura_clima WHERE registrado_en = '2026-12-02 18:00-05'), now(), now());

INSERT INTO alerta (parada_id, nivel, mensaje, ocupacion_pct, atendida, atendida_en, afluencia_id, creado_en, actualizado_en)
SELECT a.parada_id, x.nivel, p.nombre || ': ' || a.personas_espera || ' personas esperando', round(a.personas_espera * 100.0 / p.capacidad),
       x.atendida, CASE WHEN x.atendida THEN a.registrado_en + interval '20 minutes' END, a.id, a.registrado_en, a.registrado_en
FROM (VALUES ('TR-35', 'ALTA', TRUE), ('TR-22', 'CRITICA', TRUE), ('TR-01', 'CRITICA', FALSE), ('TR-28', 'MEDIA', TRUE), ('TR-32', 'ALTA', FALSE)) AS x(codigo, nivel, atendida)
JOIN parada p ON p.codigo = x.codigo
JOIN afluencia a ON a.parada_id = p.id AND a.registrado_en < '2026-12-03';

INSERT INTO parada_favorita (usuario_id, parada_id, alias, creado_en, actualizado_en)
SELECT u.id, p.id, x.alias, now(), now()
FROM (VALUES ('mquishpe', 'TR-28', 'Casa'), ('mquishpe', 'TR-11', 'Universidad'), ('jandrango', 'TR-22', 'Trabajo'),
             ('lsimbana', 'TR-01', 'Metro'), ('dcaiza', 'TR-15', 'Centro')) AS x(usuario, codigo, alias)
JOIN usuario u ON u.username = x.usuario JOIN parada p ON p.codigo = x.codigo;

INSERT INTO aviso (usuario_id, parada_id, umbral_pct, hora_desde, hora_hasta, activo, creado_en, actualizado_en)
SELECT u.id, p.id, x.umbral, x.desde, x.hasta, x.activo, now(), now()
FROM (VALUES ('mquishpe', 'TR-28', 40, '06:30', '08:00', TRUE), ('jandrango', 'TR-22', 50, '06:00', '07:30', TRUE),
             ('lsimbana', 'TR-01', 60, '17:00', '19:00', TRUE), ('dcaiza', 'TR-15', 40, NULL, NULL, TRUE),
             ('ptoapanta', 'TR-35', 30, '05:30', '07:00', FALSE)) AS x(usuario, codigo, umbral, desde, hasta, activo)
JOIN usuario u ON u.username = x.usuario JOIN parada p ON p.codigo = x.codigo;

-- Cargas: 5 del sistema externo (SOAP) y 5 pruebas de estrés
INSERT INTO carga_datos (tipo, solicitados, procesados, guardados, duplicados, rechazados, porcentaje_errores, estado, mensaje, duracion_ms,
                         sistema_externo_id, archivo, tamano_lote, lotes, iniciado_en, terminado_en, creado_en, actualizado_en)
SELECT 'SOAP', x.filas, x.filas, x.ins, x.dup, x.rech, 0, x.estado,
       x.ins || ' insertadas, ' || x.dup || ' duplicadas y ' || x.rech || ' rechazadas de ' || x.filas, x.ms,
       (SELECT id FROM sistema_externo WHERE codigo = x.sistema), x.archivo, x.lote, ceil(x.filas::numeric / x.lote), x.inicio::timestamptz,
       x.inicio::timestamptz + (x.ms || ' milliseconds')::interval, now(), now()
FROM (VALUES ('CONTABUS-NORTE', 'norte-semana-47.csv', 1200, 1200, 0, 0, 'COMPLETADA', 1840, 200, '2026-11-30 22:00-05'),
             ('CONTABUS-SUR', 'sur-semana-47.csv', 1500, 1488, 2, 10, 'CON_ERRORES', 2210, 500, '2026-11-30 22:05-05'),
             ('TORNIQUETES-RECAUDO', 'torniquetes-2026-12-01.csv', 800, 800, 0, 0, 'COMPLETADA', 1015, 800, '2026-12-01 23:00-05'),
             ('SENSORES-IOT', 'andenes-2026-12-01.csv', 600, 590, 6, 4, 'CON_ERRORES', 902, 100, '2026-12-01 23:10-05'),
             ('CONTABUS-NORTE', 'norte-2026-12-02.csv', 300, 300, 0, 0, 'COMPLETADA', 455, 300, '2026-12-02 22:00-05'))
     AS x(sistema, archivo, filas, ins, dup, rech, estado, ms, lote, inicio);

INSERT INTO carga_error (carga_id, fila, codigo_parada, parada_id, codigo, mensaje)
SELECT c.id, x.fila, x.codigo_parada, (SELECT id FROM parada WHERE codigo = x.codigo_parada), x.codigo, x.mensaje
FROM (VALUES ('sur-semana-47.csv', 14, 'TR-99', 'PARADA_DESCONOCIDA', 'No existe la parada ''TR-99'''),
             ('sur-semana-47.csv', 233, 'TR-28', 'FORMATO_FECHA', 'fechaHora no es una fecha válida: ''2026-11-31 07h'''),
             ('sur-semana-47.csv', 870, 'TR-30', 'DUPLICADO', 'Ya existe una lectura de Químiag en esa fecha y hora'),
             ('andenes-2026-12-01.csv', 41, 'TR-12', 'PERSONAS_FUERA_DE_RANGO', 'personasEspera = 9999 (debe estar entre 0 y 5000)'),
             ('andenes-2026-12-01.csv', 302, '', 'CAMPO_VACIO', 'Falta el código de la parada'))
     AS x(archivo, fila, codigo_parada, codigo, mensaje)
JOIN carga_datos c ON c.archivo = x.archivo;

INSERT INTO carga_datos (tipo, solicitados, procesados, guardados, rechazados, porcentaje_errores, estado, mensaje, duracion_ms, iniciado_en, terminado_en, creado_en, actualizado_en)
SELECT 'ESTRES', x.n, x.n, x.n, 0, 0, 'COMPLETADA', x.n || ' de ' || x.n || ' lecturas guardadas y verificadas en PostgreSQL', x.ms,
       x.inicio::timestamptz, x.inicio::timestamptz + (x.ms || ' milliseconds')::interval, now(), now()
FROM (VALUES (2000, 2400, '2026-12-03 10:00-05'), (5000, 5600, '2026-12-03 10:05-05'), (10000, 11800, '2026-12-03 10:10-05'),
             (10000, 9100, '2026-12-03 10:20-05'), (2000, 2100, '2026-12-03 10:30-05')) AS x(n, ms, inicio);

INSERT INTO prueba_estres (carga_id, concurrencia, peticiones_ok, peticiones_fallidas, duracion_ms, peticiones_por_seg, latencia_promedio_ms,
                           latencia_p50_ms, latencia_p95_ms, latencia_p99_ms, latencia_max_ms, servidor_promedio_ms, verificados_bd, dias_cubiertos, paradas_cubiertas)
SELECT c.id, x.conc, c.solicitados, 0, c.duracion_ms, round(c.solicitados * 1000.0 / c.duracion_ms, 2), x.prom, x.p50, x.p95, x.p99, x.max, x.srv, c.solicitados, 7, 35
FROM (VALUES ('2026-12-03 10:00-05', 10, 11.2, 9.8, 21.0, 33.5, 80.1, 1.9), ('2026-12-03 10:05-05', 25, 26.4, 22.1, 48.7, 70.2, 140.3, 2.4),
             ('2026-12-03 10:10-05', 50, 54.9, 47.3, 102.6, 150.8, 310.0, 3.1), ('2026-12-03 10:20-05', 25, 21.8, 19.9, 40.3, 61.0, 120.7, 2.2),
             ('2026-12-03 10:30-05', 10, 10.1, 9.2, 18.8, 29.4, 66.2, 1.8)) AS x(inicio, conc, prom, p50, p95, p99, max, srv)
JOIN carga_datos c ON c.tipo = 'ESTRES' AND c.iniciado_en = x.inicio::timestamptz;

-- Abordajes: ocupación después = antes − bajan + suben; cobrado = suben × tarifa de la ruta
INSERT INTO abordaje (unidad_id, parada_id, usuario_id, suben, bajan, quedan_esperando, ocupacion_antes, ocupacion_despues, tarifa_cobrada, sentido, registrado_en)
SELECT u.id, p.id, (SELECT id FROM usuario WHERE username = 'mquishpe'), x.suben, x.bajan, x.quedan, x.antes, x.antes - x.bajan + x.suben,
       x.suben * COALESCE(r.tarifa, 0.35), x.sentido, x.cuando::timestamptz
FROM (VALUES ('TB-001', 'TR-35', 60, 0, 120, 0, 'SN', '2026-12-01 07:05-05'), ('TB-001', 'TR-28', 40, 12, 80, 60, 'SN', '2026-12-01 07:14-05'),
             ('TB-002', 'TR-22', 90, 5, 300, 20, 'SN', '2026-12-01 07:18-05'), ('TB-003', 'TR-11', 25, 60, 40, 140, 'NS', '2026-12-01 13:02-05'),
             ('TB-004', 'TR-01', 120, 0, 600, 10, 'NS', '2026-12-01 17:35-05')) AS x(unidad, parada, suben, bajan, quedan, antes, sentido, cuando)
JOIN unidad u ON u.codigo = x.unidad JOIN parada p ON p.codigo = x.parada LEFT JOIN ruta r ON r.id = u.ruta_id;

INSERT INTO actividad (fecha, texto, tono, usuario) VALUES
  ('2026-12-01 06:55-05', 'Inicio de operación del día',                           'neutral', 'sistema'),
  ('2026-12-01 07:05-05', 'Abordaje: TB-001 en Terminal Quitumbe (+60)',            'int',     'sistema'),
  ('2026-11-30 22:00-05', 'Carga SOAP de CONTABUS-NORTE: 1200 insertadas',          'ext',     'sistema'),
  ('2026-11-30 22:05-05', 'Carga SOAP de CONTABUS-SUR: 10 rechazadas, 2 duplicadas','warn',    'sistema'),
  ('2026-12-03 10:10-05', 'Prueba de estrés: 10 000 lecturas verificadas',          'ok',      'sistema');
