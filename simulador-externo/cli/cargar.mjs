#!/usr/bin/env node
// ContaBus por línea de comandos: el mismo cliente SOAP de la pantalla (src/soap.js), para medir la saturación.
//
//   node cli/cargar.mjs --csv ../datos-carga/afluencia_10000.csv --lote 1000 [--paralelo 2] [--sistemas 3]
//        [--url http://localhost:8080/ws/afluencia] [--sistema EPMTPQ-CONTADORES] [--clave …] [--prueba "b) lote 1000"]
// Imprime una línea JSON con el resultado (tiempo, filas/s, insertadas, duplicadas, rechazadas).
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { consultarCarga, desplazar, enviarCarga, leerCsv } from '../src/soap.js'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const url = arg('url', 'http://localhost:8080/ws/afluencia')
const sistema = arg('sistema', process.env.TROLETRACE_SOAP_SISTEMA ?? 'EPMTPQ-CONTADORES')
const clave = arg('clave', process.env.TROLETRACE_SOAP_CLAVE ?? 'Contadores-Dev-2026')
const csv = arg('csv')
if (!csv) { console.error('Falta --csv'); process.exit(2) }
const tamanoLote = Number(arg('lote', 1000)); const paralelo = Number(arg('paralelo', 1)); const sistemas = Number(arg('sistemas', 1))
const filas = leerCsv(readFileSync(csv, 'utf8'))

const t0 = performance.now()
let lotes = 0
const r = await Promise.all(Array.from({ length: sistemas }, (_, k) => enviarCarga({
  url, sistema, clave, archivo: `${basename(csv)}${sistemas > 1 ? ` (sistema ${k + 1})` : ''}`, filas: desplazar(filas, -7 * k), tamanoLote, paralelo,
  alLote: () => { lotes++; if (lotes % 500 === 0) process.stderr.write(`  ${lotes} lotes…\n`) },
})))
const ms = performance.now() - t0
const reporte = await consultarCarga({ url, sistema, clave, idCarga: r[0].idCarga, maxErrores: 5 })
const suma = (k) => r.reduce((s, x) => s + x[k], 0)
console.log(JSON.stringify({
  prueba: arg('prueba', 'manual'), filas: filas.length * sistemas, lote: tamanoLote, paralelo, sistemas, ms: Math.round(ms),
  filasPorSeg: Math.round((filas.length * sistemas) / (ms / 1000)), insertadas: suma('insertados'), duplicadas: suma('duplicados'),
  rechazadas: suma('rechazados'), lotes: suma('lotes'), cargas: r.map((x) => x.idCarga), estado: reporte.estado,
  ejemploErrores: reporte.errores.slice(0, 3),
}))
