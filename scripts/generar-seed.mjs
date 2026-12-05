// Genera backend/src/main/resources/db/migration/V2__datos_base_trolebus.sql a partir de
// database/datos/paradas-trolebus.json: paradas con coordenadas reales de OpenStreetMap, rutas y unidades.
// El kilometraje de cada parada se mide SOBRE la geometría real del corredor (lineaSur), desde El Labrador.
//   node scripts/generar-seed.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { datosBase } from '../frontend/src/lib/modelo.js'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const datos = JSON.parse(readFileSync(join(raiz, 'database/datos/paradas-trolebus.json'), 'utf8'))
const { paradas, rutas, unidades } = datosBase(datos)
const q = (s) => (s == null || s === '' ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`)
const id = (codigo) => `(SELECT id FROM parada WHERE codigo = ${q(codigo)})`
const codigoDe = (pid) => paradas.find((p) => p.id === pid).codigo

const filas = paradas.map((p) => `(${q(p.codigo)}, ${q(p.nombre)}, ${q(p.tipo)}, ${p.orden}, ${p.latitud}, ${p.longitud}, ${p.kmDesdeLabrador.toFixed(2)}, ${p.capacidad}, ${q(p.sector)}, ${q(p.conexiones)}, TRUE, now(), now())`)
const rutasSql = rutas.map((r) => `(${q(r.codigo)}, ${q(r.nombre)}, ${q(r.descripcion)}, ${id(codigoDe(r.paradaOrigenId))}, ${id(codigoDe(r.paradaDestinoId))}, ${q(r.color)}, ${r.frecuenciaMin}, ${q(r.horaInicio)}, ${q(r.horaFin)}, 25, TRUE, now(), now())`)
const unidadesSql = unidades.map((u) => `(${q(u.codigo)}, ${q(u.modelo)}, ${u.capacidad}, ${q(u.estado)}, (SELECT id FROM ruta WHERE codigo = ${q(rutas[u.rutaId - 1].codigo)}), ${id(codigoDe(u.paradaActualId))}, ${u.ocupacion}, ${u.anio}, now(), now())`)
const km = paradas.at(-1).kmDesdeLabrador

const sql = `-- GENERADO por scripts/generar-seed.mjs desde database/datos/paradas-trolebus.json (no editar a mano).
-- Corredor central Trolebús de Quito: ${paradas.length} paradas, ${km.toFixed(1)} km desde El Labrador hasta Quitumbe.
-- Coordenadas y geometría: © OpenStreetMap contributors (ODbL), relaciones de los circuitos C1, C4 y C6.

INSERT INTO parada (codigo, nombre, tipo, orden, latitud, longitud, km_desde_labrador, capacidad, sector, conexiones, activa, creado_en, actualizado_en) VALUES
${filas.join(',\n')};

INSERT INTO ruta (codigo, nombre, descripcion, parada_origen_id, parada_destino_id, color, frecuencia_min, hora_inicio, hora_fin, velocidad_kmh, activa, creado_en, actualizado_en) VALUES
${rutasSql.join(',\n')};

-- 46 unidades eléctricas (dato de flota publicado en 2025); modelos ilustrativos.
INSERT INTO unidad (codigo, modelo, capacidad, estado, ruta_id, parada_actual_id, ocupacion, anio, creado_en, actualizado_en) VALUES
${unidadesSql.join(',\n')};
`
writeFileSync(join(raiz, 'backend/src/main/resources/db/migration/V2__datos_base_trolebus.sql'), sql)
console.log(`OK: ${paradas.length} paradas, ${rutas.length} rutas, ${unidades.length} unidades · ${km.toFixed(2)} km sobre la geometría real`)
