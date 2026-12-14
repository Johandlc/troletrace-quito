# Informe de saturación: carga masiva por SOAP

**TroleTrace CRM** · 14 de diciembre de 2026 · Medido en GitHub Actions (`.github/workflows/saturacion.yml`, corrida 49341037781):
runner ubuntu-26.04 de 4 vCPU y 16 GB, backend y PostgreSQL 16 con `docker-compose.prod.yml` (perfil `prod`, pool HikariCP de 10),
sistema externo = `simulador-externo/cli/cargar.mjs`, el mismo cliente SOAP de la pantalla del puerto 5174. Entre prueba y prueba
se borran las cargas y se hace `VACUUM ANALYZE`.

| Prueba | Filas | Lote | Envíos en paralelo | Tiempo | Filas/s | Insertadas | Duplicadas | Rechazadas |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| a) Fila por fila (10 000 llamadas SOAP) | 10 000 | 1 | 1 | 37,6 s | 266 | 10 000 | 0 | 0 |
| b) Por lotes de 100 | 10 000 | 100 | 1 | 1,8 s | 5 454 | 10 000 | 0 | 0 |
| b) Por lotes de 1 000 | 10 000 | 1 000 | 1 | 1,2 s | 8 511 | 10 000 | 0 | 0 |
| b) Por lotes de 5 000 (control) | 10 000 | 5 000 | 1 | 1,2 s | 8 408 | 10 000 | 0 | 0 |
| c) 50 000 filas con ~2 % de errores | 50 000 | 1 000 | 1 | 7,3 s | 6 824 | 49 016 | 95 | 889 |
| c) 50 000 filas, lote 2 000 | 50 000 | 2 000 | 3 | 4,2 s | 11 956 | 49 016 | 95 | 889 |
| d) 3 sistemas a la vez, pool de 10 | 3 × 10 000 | 1 000 | 2 por sistema | 2,4 s | 12 280 | 30 000 | 0 | 0 |
| d) 3 sistemas a la vez, pool de 3 | 3 × 10 000 | 1 000 | 2 por sistema | 5,0 s | 6 003 | 30 000 | 0 | 0 |

**a) contra b).** Mandar una fila por llamada es **32 veces más lento** que mandarlas de 1 000 en 1 000: cada llamada paga la red,
el parseo y la validación del sobre, la comprobación de la credencial y un commit. Con lotes eso se paga una vez cada 1 000 filas
y las filas entran con un solo `batchUpdate`. Pasar de 1 000 a 5 000 ya no mejora (8 511 frente a 8 408 filas/s): el sobre crece y
el costo queda en el `INSERT`, no en la llamada. **El mejor lote es 1 000**.

**c) Volumen alto.** Las 50 000 filas se procesaron completas. Los totales cuadran: 49 016 + 95 + 889 = 50 000. Los 889 rechazos
son los errores de formato puestos a propósito en el CSV y los 95 duplicados los frena el UNIQUE con `ON CONFLICT DO NOTHING`.
Todos quedaron en `carga_error` con su número de línea y se ven en *Integraciones › Cargas recibidas*. Enviando 3 lotes a la vez
el tiempo baja de 7,3 s a 4,2 s, con el mismo resultado: cada lote es su propia transacción.

**d) ¿Aguantó el pool?** Sí. Con el pool de 10, tres sistemas enviando a la vez ocuparon como máximo **6 de 10 conexiones**
(muestreo de `pg_stat_activity` cada 0,2 s). Con el pool reducido a 3 se usaron las **3 de 3** y el tiempo se duplicó (2,4 s →
5,0 s), porque los lotes esperaban turno para tomar una conexión. Aun así **no hubo ningún error** «Connection is not available» y
las 30 000 filas entraron: cada lote retiene la conexión sólo mientras dura su transacción y Hikari encola al resto.

**e) Búsqueda sobre 59 016 filas** (`EXPLAIN ANALYZE`; el índice se borra dentro de `BEGIN … ROLLBACK` para medir sin él):

| Consulta | Con índice | Sin índice |
|---|---|---|
| Últimas 50 lecturas de una parada (`parada_id = 10 ORDER BY registrado_en DESC`) | Index Scan `ix_afluencia_parada_fecha`, **0,12 ms** | Seq Scan + sort, 5,50 ms (45 veces más) |
| Resumen de un día (`registrado_en` entre dos fechas) | Index Scan `ix_afluencia_fecha`, **0,45 ms** | Seq Scan, 5,37 ms (12 veces más) |

Sin índice PostgreSQL lee la tabla entera en cada búsqueda y el costo crece con cada carga; con índice sólo lee las filas pedidas.

**Conclusión.** El cuello de botella no es la base sino el número de llamadas: por lotes de 1 000 el mismo trabajo baja de 37,6 s a
1,2 s. La carga es segura ante errores (una fila mala no tumba el lote) y ante repetidos (UNIQUE + `ON CONFLICT`), el pool de 10
sobra para tres sistemas externos a la vez, y los índices de las FK y de la fecha mantienen las búsquedas bajo 1 ms con 59 000
filas. Recomendación: lotes de 1 000, hasta 3 envíos en paralelo por sistema y pool de 10.
