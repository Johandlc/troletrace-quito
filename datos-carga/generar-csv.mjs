// Genera los CSV de la carga masiva del sistema externo (contadores de pasajeros del Trolebús).
//
//   node datos-carga/generar-csv.mjs                 → afluencia_10000.csv (todo válido) y afluencia_50000.csv (~2 % con errores)
//   node datos-carga/generar-csv.mjs 20000 0.05 x.csv → N filas, porcentaje de errores, archivo
//
// Columnas: codigo_parada,fecha_hora,personas_espera,ingresos,salidas,sentido   (fecha en hora de Quito, ISO sin zona)
// Cada fila es la lectura de un contador en una parada durante un intervalo de 5 minutos, dentro del horario del
// Trolebús (L-V 05:00–22:00, sábado 06:00–21:00, domingo 06:00–20:00). Paradas reales (database/datos).
// Errores intencionales: campo vacío, número o fecha mal escritos, parada inexistente, fuera de rango y duplicados.
// Semilla fija: siempre genera los mismos archivos.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const paradas = JSON.parse(readFileSync(join(aqui, '../database/datos/paradas-trolebus.json'), 'utf8')).paradas
  .map(([codigo, nombre, tipo, , , sector, , capacidad]) => ({ codigo, nombre, tipo, sector, capacidad }))

function aleatorio(semilla) {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const HORARIO = { 0: [360, 1200], 6: [360, 1260] } // domingo, sábado; el resto 05:00–22:00
const campana = (x, c, s) => Math.exp(-0.5 * ((x - c) / s) ** 2)
function intensidad(p, minuto, finDeSemana) {
  if (finDeSemana) return 0.25 + campana(minuto, 660, 150) + 0.6 * campana(minuto, 1020, 120)
  const m = campana(minuto, 435, 55); const t = campana(minuto, 1095, 70); const a = campana(minuto, 780, 60)
  const v = p.sector === 'SUR' ? 0.1 + m + 0.35 * t + 0.12 * a : p.sector === 'CENTRO' ? 0.1 + 0.62 * m + 0.85 * t + 0.32 * a : 0.1 + 0.38 * m + t + 0.15 * a
  return v * (p.tipo === 'TERMINAL' ? 1.12 : p.tipo === 'ESTACION' ? 1.05 : 1)
}
const dos = (n) => String(n).padStart(2, '0')

/** Todos los intervalos posibles (día × 5 min × parada) entre dos fechas (inclusive), en orden. */
function intervalos(desde, hasta) {
  const out = []
  for (let d = new Date(desde + 'T00:00:00Z'); d <= new Date(hasta + 'T00:00:00Z'); d = new Date(d.getTime() + 86400000)) {
    const dia = d.getUTCDay()
    const [ini, fin] = HORARIO[dia] ?? [300, 1320]
    const fecha = d.toISOString().slice(0, 10)
    for (let m = ini; m < fin; m += 5) for (const p of paradas) out.push({ fecha, minuto: m, p, finDeSemana: dia === 0 || dia === 6 })
  }
  return out
}

function filaValida(s, rnd) {
  const pico = intensidad(s.p, s.minuto, s.finDeSemana)
  const personas = Math.max(0, Math.round(s.p.capacidad * 0.22 * pico * (0.8 + 0.4 * rnd())))
  const ingresos = Math.round(personas * (0.6 + 0.5 * rnd()))
  const salidas = Math.round(personas * (0.3 + 0.6 * rnd()))
  const seg = Math.floor(rnd() * 240)
  const hora = `${dos(Math.floor(s.minuto / 60))}:${dos(s.minuto % 60 + Math.floor(seg / 60))}:${dos(seg % 60)}`
  const sentido = s.minuto < 720 ? (s.p.sector === 'NORTE' ? (rnd() < 0.45 ? 'SN' : 'NS') : (rnd() < 0.78 ? 'SN' : 'NS')) : (rnd() < 0.3 ? 'SN' : 'NS')
  return [s.p.codigo, `${s.fecha}T${hora}`, personas, ingresos, salidas, sentido]
}

const ERRORES = [
  (f) => ['', f[1], f[2], f[3], f[4], f[5]], //               código de parada vacío
  (f) => [f[0], f[1], '', f[3], f[4], f[5]], //               personas vacío
  (f) => [f[0], f[1], 'doce', f[3], f[4], f[5]], //           número mal escrito
  (f) => [f[0], f[1].replace('T', ' ').slice(0, 13) + 'h', f[2], f[3], f[4], f[5]], // fecha mal escrita
  (f) => [f[0], '2026-13-45T25:00:00', f[2], f[3], f[4], f[5]], // fecha imposible
  (f) => ['TR-99', f[1], f[2], f[3], f[4], f[5]], //          parada inexistente
  (f) => [f[0], f[1], 9999, f[3], f[4], f[5]], //             personas fuera de rango
  (f) => [f[0], f[1], f[2], '-3', f[4], f[5]], //             ingresos negativos
  (f) => [f[0], f[1], f[2], f[3], f[4], 'NORTE'], //          sentido inválido
]

export function generar(cantidad, pctErrores, desde, hasta, semilla) {
  const rnd = aleatorio(semilla)
  const todos = intervalos(desde, hasta)
  if (cantidad > todos.length) throw new Error(`Sólo hay ${todos.length} intervalos entre ${desde} y ${hasta}`)
  const paso = todos.length / cantidad
  const filas = []
  for (let i = 0; i < cantidad; i++) filas.push(filaValida(todos[Math.floor(i * paso)], rnd))
  let errores = 0
  if (pctErrores > 0) {
    const n = Math.round(cantidad * pctErrores)
    for (let k = 0; k < n; k++) {
      const i = 10 + Math.floor(rnd() * (cantidad - 10))
      if (k % 10 === 9) filas[i] = [...filas[i - 1 - Math.floor(rnd() * 5)]] // duplicado exacto de una fila anterior
      else filas[i] = ERRORES[k % ERRORES.length](filas[i])
      errores++
    }
  }
  return { filas, errores }
}

function escribir(nombre, { filas }) {
  const texto = ['codigo_parada,fecha_hora,personas_espera,ingresos,salidas,sentido', ...filas.map((f) => f.join(','))].join('\n') + '\n'
  writeFileSync(join(aqui, nombre), texto)
  console.log(`${nombre}: ${filas.length} filas`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , n, pct, archivo] = process.argv
  if (n) {
    escribir(archivo ?? `afluencia_${n}.csv`, generar(Number(n), Number(pct ?? 0), '2026-09-01', '2026-11-29', 7))
  } else {
    escribir('afluencia_10000.csv', generar(10000, 0, '2026-11-23', '2026-11-29', 20261123))
    escribir('afluencia_50000.csv', generar(50000, 0.02, '2026-10-12', '2026-11-22', 20261012))
  }
}
