// Genera database/simulacion-10000.sql: 10 000 registros de afluencia simulados (mismo modelo y misma semilla
// que POST /api/v1/simulaciones/ejecutar), listos para ejecutar en pgAdmin 4 (Query Tool) o con psql.
//   node scripts/generar-simulacion-sql.mjs [cantidad] [semilla]
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { datosBase, simular } from '../frontend/src/lib/modelo.js'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const datos = JSON.parse(readFileSync(join(raiz, 'database/datos/paradas-trolebus.json'), 'utf8'))
const cantidad = Number(process.argv[2] ?? 10000)
const semilla = Number(process.argv[3] ?? 20261202)
const { paradas } = datosBase(datos)
const { registros, picos } = simular(paradas, { cantidad, semilla, fechaBase: new Date() })
const porId = new Map(paradas.map((p) => [p.id, p.codigo]))

const filas = registros.map((r) => {
  // La hora se guarda relativa al día en que se ejecuta el script (CURRENT_DATE en Quito).
  const min = Math.round(r.minuto * 60) / 60
  return `((SELECT id FROM parada WHERE codigo='${porId.get(r.paradaId)}'), (CURRENT_DATE AT TIME ZONE 'America/Guayaquil')::date + make_interval(secs => ${Math.round(min * 60)}), ${r.personasEspera}, ${r.ingresos}, ${r.salidas}, '${r.sentido}')`
})
const bloques = []
for (let i = 0; i < filas.length; i += 1000) bloques.push(filas.slice(i, i + 1000))
const sql = `-- ${cantidad} registros de afluencia SIMULADOS para el Trolebús de Quito (semilla ${semilla}).
-- Generado por scripts/generar-simulacion-sql.mjs. Ejecútalo en pgAdmin 4 → Query Tool sobre la base "troletrace".
-- Equivale a POST /api/v1/simulaciones/ejecutar {"cantidad": ${cantidad}, "semilla": ${semilla}}.
BEGIN;
DELETE FROM alerta WHERE mensaje LIKE '[SIM]%';
DELETE FROM simulacion;
CREATE TEMP TABLE _sim (parada_id BIGINT, ts TIMESTAMP, personas INT, ingresos INT, salidas INT, sentido VARCHAR(2)) ON COMMIT DROP;
${bloques.map((b) => `INSERT INTO _sim VALUES\n${b.join(',\n')};`).join('\n')}
WITH s AS (
  INSERT INTO simulacion (nombre, cantidad, semilla, fecha_base, factor_lluvia, estado, registros_generados, duracion_ms, creado_en, actualizado_en)
  VALUES ('Simulación SQL ${cantidad} registros', ${cantidad}, ${semilla}, (now() AT TIME ZONE 'America/Guayaquil')::date, 1.0, 'COMPLETADA', ${registros.length}, 0, now(), now())
  RETURNING id
)
INSERT INTO afluencia (parada_id, registrado_en, personas_espera, ingresos, salidas, sentido, fuente, simulacion_id, creado_en, actualizado_en)
SELECT parada_id, ts AT TIME ZONE 'America/Guayaquil', personas, ingresos, salidas, sentido, 'SIMULACION', s.id, now(), now() FROM _sim, s;
INSERT INTO alerta (parada_id, nivel, mensaje, ocupacion_pct, atendida, creado_en, actualizado_en) VALUES
${picos.filter((p) => p.ocupacionPct >= 95).map((p) => `((SELECT id FROM parada WHERE codigo='${porId.get(p.paradaId)}'), '${p.ocupacionPct >= 100 ? 'CRITICA' : 'ALTA'}', '[SIM] ${p.parada.replace(/'/g, "''")}: ${p.personas} personas esperando a las ${p.hora} (${p.ocupacionPct} % de capacidad)', ${p.ocupacionPct}, FALSE, now(), now())`).join(',\n')};
COMMIT;
SELECT COUNT(*) AS registros_afluencia FROM afluencia;
`
writeFileSync(join(raiz, 'database/simulacion-10000.sql'), sql)
console.log(`OK: ${registros.length} registros · ${picos.filter((p) => p.ocupacionPct >= 95).length} alertas → database/simulacion-10000.sql`)
console.log('Picos:', picos.slice(0, 5).map((p) => `${p.parada} ${p.ocupacionPct}% ${p.hora}`).join(' | '))
