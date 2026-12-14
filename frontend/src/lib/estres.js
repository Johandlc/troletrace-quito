// Prueba de estrés con datos válidos.
//
// Las lecturas NO son ruido aleatorio ni llevan errores a propósito: salen de un modelo de demanda calibrado
// con cifras oficiales y cumplen todas las reglas que el backend exige a un contador real.
//
//  · Paradas: las 35 paradas reales del corredor (OpenStreetMap, misma tabla parada de la base).
//  · Horario: circuito C1 de la Empresa de Pasajeros de Quito: L-V 05:00–22:00, sábado 06:00–21:00, domingo 06:00–20:00.
//  · Demanda: 120 000 viajes en día laborable, 82 000 el sábado y 60 000 el domingo (balance oficial, diciembre de 2026).
//    Cada día se reparte entre paradas según su capacidad y a lo largo del día con la curva de demanda del proyecto
//    (picos 07:15 y 18:15, igual que lib/modelo.js y ModeloDemanda.java).
//  · Cada lectura es un intervalo de 5 minutos de una parada: ingresos (personas que entraron), salidas y personas
//    esperando = llegadas por minuto × espera promedio (mitad de la frecuencia: 3 min en hora pico, 5 min en el valle,
//    6 min el fin de semana) + quienes no alcanzaron a subir cuando la demanda supera el cupo libre de la unidad.
//  · Las lecturas cubren los últimos 7 días completos (una semana con su sábado y su domingo), repartidas parejo
//    entre días, horas y paradas: ninguna parada ni intervalo se repite.
//
// Las mismas reglas de validación están en backend/.../estres/rules/ReglasAforo.java.

import { aleatorio, intensidad, sentidoDe } from './modelo'

export const CANTIDADES_ESTRES = [2000, 5000, 10000]
export const CONCURRENCIAS = [10, 25, 50]

export const REFERENCIA = {
  fuente: 'Empresa de Pasajeros de Quito, balance de diciembre de 2026 (publicado por El Comercio)',
  demanda: { LABORABLE: 120000, SABADO: 82000, DOMINGO: 60000 },
  horario: { LABORABLE: [5 * 60, 22 * 60], SABADO: [6 * 60, 21 * 60], DOMINGO: [6 * 60, 20 * 60] },
  intervaloMin: 5,
  diasAtrasMax: 56,
  maximoConteo: 5000,
}

const DIA_MS = 86400000
const OFFSET_QUITO_MS = -5 * 3600000 // Ecuador continental no usa horario de verano

/** Fecha de Quito (año, mes, día, día de la semana, minuto del día) de un instante. */
export function enQuito(ms) {
  const d = new Date(ms + OFFSET_QUITO_MS)
  return { dia: Math.floor((ms + OFFSET_QUITO_MS) / DIA_MS), semana: d.getUTCDay(), minuto: d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 }
}
export const tipoDia = (semana) => (semana === 6 ? 'SABADO' : semana === 0 ? 'DOMINGO' : 'LABORABLE')
const inicioDiaMs = (dia) => dia * DIA_MS - OFFSET_QUITO_MS

/** Frecuencia combinada del corredor (min) según la hora y el tipo de día. */
function frecuencia(tipo, minuto) {
  if (tipo !== 'LABORABLE') return 6
  const pico = (minuto >= 360 && minuto < 510) || (minuto >= 1020 && minuto < 1170)
  return pico ? 3 : 5
}

/** Curva del fin de semana: sin picos de oficina, más gente a media mañana y al mediodía. */
function forma(p, tipo, minuto) {
  if (tipo === 'LABORABLE') return intensidad(p.sector, p.tipo, Math.min(Math.max(minuto, 330), 1380)) + 0.02
  const z1 = (minuto - 11 * 60) / 150
  const z2 = (minuto - 17 * 60) / 120
  return 0.25 + Math.exp(-0.5 * z1 * z1) + 0.6 * Math.exp(-0.5 * z2 * z2)
}
const espejo = (s) => (s === 'NORTE' ? 'SUR' : s === 'SUR' ? 'NORTE' : 'CENTRO')

function poisson(media, rnd) {
  if (media <= 0) return 0
  if (media > 40) return Math.max(0, Math.round(media + Math.sqrt(media) * rnd.normal()))
  const l = Math.exp(-media)
  let k = 0
  let pr = 1
  do { k++; pr *= rnd.siguiente() } while (pr > l)
  return k - 1
}

/**
 * Genera `cantidad` lecturas válidas.
 * @param paradas  paradas de la base (id, codigo, nombre, sector, tipo, capacidad, activa)
 * @param ahora    instante de referencia (ms): se usan los 7 días completos anteriores a hoy en Quito
 */
export function generarLecturas(paradas, cantidad, { semilla = Date.now(), ahora = Date.now() } = {}) {
  const activas = paradas.filter((p) => p.activa !== false).sort((a, b) => (a.orden ?? a.id) - (b.orden ?? b.id))
  if (!activas.length) throw new Error('No hay paradas activas para generar lecturas')
  const rnd = aleatorio(semilla)
  const capTotal = activas.reduce((s, p) => s + p.capacidad, 0)
  const hoy = enQuito(ahora).dia

  // 1) todos los intervalos posibles (día × intervalo × parada) de la última semana
  const slots = []
  const sumaForma = new Map() // por día-parada: para repartir la demanda del día entre sus intervalos
  for (let d = hoy - 7; d < hoy; d++) {
    const semana = new Date(d * DIA_MS).getUTCDay()
    const tipo = tipoDia(semana)
    const [ini, fin] = REFERENCIA.horario[tipo]
    for (const p of activas) {
      let s = 0; let sE = 0
      for (let m = ini; m < fin; m += REFERENCIA.intervaloMin) { s += forma(p, tipo, m); sE += forma({ ...p, sector: espejo(p.sector) }, tipo, m) }
      sumaForma.set(`${d}|${p.id}`, [s, sE])
    }
    for (let m = ini; m < fin; m += REFERENCIA.intervaloMin) for (const p of activas) slots.push([d, tipo, m, p])
  }
  if (cantidad > slots.length) throw new Error(`Sólo hay ${slots.length} intervalos posibles en la semana`)

  // 2) muestreo sistemático: reparte parejo entre días, horas y paradas, con un inicio al azar
  const paso = slots.length / cantidad
  const desfase = rnd.siguiente() * paso
  const lecturas = []
  for (let i = 0; i < cantidad; i++) {
    const [d, tipo, m, p] = slots[Math.floor(desfase + i * paso)]
    const diaParada = REFERENCIA.demanda[tipo] * (p.capacidad / capTotal) // viajes del día que empiezan en esta parada
    const [s, sE] = sumaForma.get(`${d}|${p.id}`)
    const esperadosIn = (diaParada * forma(p, tipo, m)) / s
    const esperadosOut = (diaParada * forma({ ...p, sector: espejo(p.sector) }, tipo, m)) / sE
    const ingresos = poisson(esperadosIn, rnd)
    const salidas = poisson(esperadosOut, rnd)
    const porMinuto = esperadosIn / REFERENCIA.intervaloMin
    const h = frecuencia(tipo, m)
    const cupoLibre = p.tipo === 'TERMINAL' ? 180 : h === 3 ? 45 : 90 // la unidad llega llena en la hora pico
    const rezagados = Math.max(0, porMinuto * h - cupoLibre)
    const espera = Math.min(p.capacidad * 2, Math.max(0, Math.round((porMinuto * h) / 2 + rezagados + Math.sqrt(porMinuto * h / 2 + 1) * rnd.normal() * 0.6)))
    const segundo = Math.floor(rnd.siguiente() * 240) // dentro del intervalo, sin pasar al siguiente
    lecturas.push({
      fila: i + 1, paradaId: p.id, codigo: p.codigo, parada: p.nombre,
      registradoEn: inicioDiaMs(d) + m * 60000 + segundo * 1000,
      personasEspera: espera, ingresos, salidas, sentido: sentidoDe(p.sector, m, rnd.siguiente()), tipoDia: tipo,
    })
  }
  return lecturas
}

/** Cuántos intervalos de 5 minutos × parada tiene la semana (el máximo de lecturas distintas). */
export function intervalosPosibles(paradas, ahora = Date.now()) {
  const activas = paradas.filter((p) => p.activa !== false).length
  const hoy = enQuito(ahora).dia
  let n = 0
  for (let d = hoy - 7; d < hoy; d++) {
    const [ini, fin] = REFERENCIA.horario[tipoDia(new Date(d * DIA_MS).getUTCDay())]
    n += Math.ceil((fin - ini) / REFERENCIA.intervaloMin)
  }
  return n * activas
}

/** Mismas reglas que ReglasAforo.java. Devuelve null si cumple, o {codigo, mensaje}. */
export function validarLectura(l, parada, ahora = Date.now()) {
  if (!parada) return { codigo: 'PARADA_DESCONOCIDA', mensaje: `No existe la parada ${l.paradaId}` }
  if (parada.activa === false) return { codigo: 'PARADA_INACTIVA', mensaje: `${parada.nombre} está fuera de servicio` }
  if (l.registradoEn == null || Number.isNaN(l.registradoEn)) return { codigo: 'FECHA_INVALIDA', mensaje: 'Falta la fecha' }
  if (l.registradoEn > ahora + 300000) return { codigo: 'FECHA_FUTURA', mensaje: 'La fecha está en el futuro' }
  if (l.registradoEn < ahora - REFERENCIA.diasAtrasMax * DIA_MS) return { codigo: 'FECHA_ANTIGUA', mensaje: 'La lectura tiene más de 8 semanas' }
  const q = enQuito(l.registradoEn)
  const [ini, fin] = REFERENCIA.horario[tipoDia(q.semana)]
  if (q.minuto < ini || q.minuto >= fin) return { codigo: 'FUERA_DE_HORARIO', mensaje: 'A esa hora el Trolebús no opera' }
  const max = Math.min(REFERENCIA.maximoConteo, parada.capacidad * 2)
  if (!Number.isInteger(l.personasEspera) || l.personasEspera < 0 || l.personasEspera > max) return { codigo: 'PERSONAS_FUERA_DE_RANGO', mensaje: `personasEspera debe estar entre 0 y ${max}` }
  for (const v of [l.ingresos, l.salidas]) if (!Number.isInteger(v) || v < 0 || v > REFERENCIA.maximoConteo) return { codigo: 'CONTEO_INVALIDO', mensaje: 'Ingresos y salidas entre 0 y 5000' }
  if (l.sentido !== 'SN' && l.sentido !== 'NS') return { codigo: 'SENTIDO_INVALIDO', mensaje: 'El sentido debe ser SN o NS' }
  return null
}

/** Revisa todas las lecturas antes de enviarlas y resume qué cubren. */
export function resumenLecturas(lecturas, paradas, ahora = Date.now()) {
  const porId = new Map(paradas.map((p) => [p.id, p]))
  const vistos = new Set()
  let validas = 0
  const motivos = {}
  const dias = new Map()
  const porHora = new Array(24).fill(0)
  let ingresos = 0
  for (const l of lecturas) {
    let m = validarLectura(l, porId.get(l.paradaId), ahora)
    const clave = `${l.paradaId}|${Math.floor(l.registradoEn / 300000)}`
    if (!m && vistos.has(clave)) m = { codigo: 'DUPLICADO' }
    vistos.add(clave)
    if (m) { motivos[m.codigo] = (motivos[m.codigo] ?? 0) + 1; continue }
    validas++
    ingresos += l.ingresos
    const q = enQuito(l.registradoEn)
    dias.set(q.dia, tipoDia(q.semana))
    porHora[Math.floor(q.minuto / 60)] += l.ingresos
  }
  return {
    total: lecturas.length, validas, motivos, ingresos, porHora,
    dias: [...dias.entries()].sort((a, b) => a[0] - b[0]).map(([d, t]) => ({ fecha: inicioDiaMs(d), tipo: t })),
    paradas: new Set(lecturas.map((l) => l.paradaId)).size,
  }
}

export function percentil(ordenados, p) {
  if (!ordenados.length) return null
  const i = Math.min(ordenados.length - 1, Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1))
  return ordenados[i]
}

/**
 * Envía las lecturas con `concurrencia` peticiones a la vez y mide cada una.
 * @param enviar  (lectura) => Promise que se resuelve si se guardó; si falla, lanza un error con .status y .data
 * @param alAvance (estado) => void, como mucho cada ~250 ms
 * @param senal   AbortSignal para detener
 */
export async function ejecutarEstres(lecturas, enviar, { concurrencia = 10, alAvance, senal } = {}) {
  const latencias = []
  const errores = {}
  const rechazos = {}
  let ok = 0; let fallidas = 0; let siguiente = 0
  const t0 = performance.now()
  let ultimoAviso = 0
  const avisar = (final = false) => {
    const ahora = performance.now()
    if (!alAvance || (!final && ahora - ultimoAviso < 250)) return
    ultimoAviso = ahora
    const ord = [...latencias].sort((a, b) => a - b)
    const seg = (ahora - t0) / 1000
    alAvance({ enviadas: ok + fallidas, ok, fallidas, total: lecturas.length, segundos: seg, porSegundo: seg > 0 ? (ok + fallidas) / seg : 0, p95: percentil(ord, 95), p50: percentil(ord, 50), errores: { ...errores }, rechazos: { ...rechazos } })
  }
  const trabajador = async () => {
    while (!senal?.aborted) {
      const i = siguiente++
      if (i >= lecturas.length) return
      const t = performance.now()
      try {
        await enviar(lecturas[i])
        ok++
      } catch (e) {
        fallidas++
        const st = String(e?.status ?? 'red')
        errores[st] = (errores[st] ?? 0) + 1
        const cod = e?.data?.codigo
        if (cod) rechazos[cod] = (rechazos[cod] ?? 0) + 1
      } finally {
        latencias.push(performance.now() - t)
        avisar()
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrencia, lecturas.length) }, trabajador))
  const duracionMs = Math.round(performance.now() - t0)
  avisar(true)
  const ord = latencias.sort((a, b) => a - b)
  const r2 = (v) => (v == null ? null : Math.round(v * 100) / 100)
  return {
    peticionesOk: ok, peticionesFallidas: fallidas, duracionMs, cancelada: !!senal?.aborted,
    latenciaPromedioMs: r2(ord.reduce((s, v) => s + v, 0) / (ord.length || 1)),
    latenciaP50Ms: r2(percentil(ord, 50)), latenciaP95Ms: r2(percentil(ord, 95)), latenciaP99Ms: r2(percentil(ord, 99)), latenciaMaxMs: r2(ord[ord.length - 1] ?? null),
    erroresHttp: errores, rechazos, histograma: histograma(ord),
  }
}

/** Latencias agrupadas en tramos fijos para el gráfico. */
export function histograma(ordenados) {
  const tramos = [[0, 5], [5, 10], [10, 25], [25, 50], [50, 100], [100, 250], [250, 500], [500, 1000], [1000, Infinity]]
  return tramos.map(([a, b]) => ({ desde: a, hasta: b, cantidad: ordenados.filter((v) => v >= a && v < b).length }))
}

export const MOTIVOS_ESTRES = {
  DUPLICADO: 'Lectura repetida',
  FUERA_DE_HORARIO: 'Fuera del horario de operación',
  FECHA_FUTURA: 'Fecha en el futuro',
  FECHA_ANTIGUA: 'Lectura de hace más de 8 semanas',
  FECHA_INVALIDA: 'Fecha inválida',
  PARADA_DESCONOCIDA: 'Parada inexistente',
  PARADA_INACTIVA: 'Parada fuera de servicio',
  PERSONAS_FUERA_DE_RANGO: 'Personas fuera de rango',
  CONTEO_INVALIDO: 'Ingresos o salidas inválidos',
  SENTIDO_INVALIDO: 'Sentido inválido',
}

/** Las reglas que cumple cada lectura, en palabras (se muestran en pantalla). */
export const REGLAS = [
  'La parada existe y está en servicio',
  'Dentro del horario de operación de ese día',
  'No es del futuro ni de hace más de 8 semanas',
  'Personas esperando entre 0 y el doble de la capacidad de la parada',
  'Ingresos y salidas entre 0 y 5 000',
  'Sentido S→N o N→S',
  'Una sola lectura por parada cada 5 minutos',
]
