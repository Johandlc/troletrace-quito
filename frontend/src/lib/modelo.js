// Modelo del corredor Trolebús — MISMAS fórmulas que el backend Java:
//   simulacion/rules/ModeloDemanda.java · movilidad/rules/ModeloViaje.java · shared/util/Aleatorio.java
// Se usa en el modo local (sin backend) y para generar database/simulacion-10000.sql.

export const INICIO_SERVICIO = 5 * 60 + 30
export const FIN_SERVICIO = 23 * 60
export const VELOCIDAD_BASE_KMH = 25
export const FRECUENCIA_CORREDOR_MIN = 4
export const CAPACIDAD_UNIDAD = 180
const BUSES_EN_VENTANA = 5

/** mulberry32: mismo resultado que Aleatorio.java para la misma semilla. */
export function aleatorio(semilla) {
  const hi = Math.floor(semilla / 2 ** 32)
  let a = ((semilla >>> 0) ^ hi) | 0
  const siguiente = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const normal = () => {
    const u = Math.max(siguiente(), 1e-12)
    const v = siguiente()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }
  return { siguiente, normal }
}

const campana = (x, c, s) => Math.exp(-0.5 * ((x - c) / s) ** 2)

export function intensidad(sector, tipo, minuto) {
  if (minuto < INICIO_SERVICIO || minuto > FIN_SERVICIO) return 0
  const m = campana(minuto, 7 * 60 + 15, 55)
  const t = campana(minuto, 18 * 60 + 15, 70)
  const a = campana(minuto, 13 * 60, 60)
  const base = 0.1
  const v = sector === 'SUR' ? base + 1.0 * m + 0.35 * t + 0.12 * a
    : sector === 'CENTRO' ? base + 0.62 * m + 0.85 * t + 0.32 * a
      : base + 0.38 * m + 1.0 * t + 0.15 * a
  const f = tipo === 'TERMINAL' ? 1.12 : tipo === 'ESTACION' ? 1.05 : 1.0
  return v * f
}

export function sentidoDe(sector, minuto, azar) {
  const probSN = minuto < 12 * 60 ? (sector === 'NORTE' ? 0.45 : 0.78) : (sector === 'SUR' ? 0.55 : 0.28)
  return azar < probSN ? 'SN' : 'NS'
}

export function personasEn(capacidad, sector, tipo, minuto, factorLluvia, normal) {
  const ruido = Math.exp(0.18 * normal - 0.016)
  return Math.max(0, Math.round(capacidad * 0.72 * intensidad(sector, tipo, minuto) * factorLluvia * ruido))
}

export const esHoraPico = (m) => (m >= 390 && m <= 540) || (m >= 990 && m <= 1170)
export const velocidad = (m, lluvia) => VELOCIDAD_BASE_KMH * (esHoraPico(m) ? 0.8 : 1) * (lluvia ? 0.9 : 1)
export function minutosViaje(kmA, kmB, intermedias, minuto, lluvia, ocupMedia) {
  const rodando = (Math.abs(kmA - kmB) / velocidad(minuto, lluvia)) * 60
  return rodando + intermedias * 0.28 * (1 + (Math.min(ocupMedia, 150) / 100) * 0.6)
}
export function minutosEspera(pct) {
  let e = FRECUENCIA_CORREDOR_MIN / 2
  if (pct > 100) e += (FRECUENCIA_CORREDOR_MIN * (pct - 100)) / 100
  return e
}
export const minutosCaminata = (metros) => (metros * 1.25) / 80
export const costo = (total, pct, carga) => total + 0.12 * Math.min(pct, 200) + 0.08 * Math.min(carga, 160)
export const nivelDe = (pct) => (pct < 40 ? 'BAJA' : pct < 70 ? 'MEDIA' : pct < 100 ? 'ALTA' : 'CRITICA')
const r1 = (v) => Math.round(v * 10) / 10

export function metros(lat1, lon1, lat2, lon2) {
  const rad = (g) => (g * Math.PI) / 180
  const dLat = rad(lat2 - lat1); const dLon = rad(lon2 - lon1)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
  return 6371000 * 2 * Math.asin(Math.sqrt(h))
}

/** Distancia (km) recorrida sobre una polilínea [[lat, lon], …] hasta el punto más cercano a (lat, lon). */
export function kmEnLinea(linea, lat, lon) {
  let acumulado = 0
  let mejor = { d: Infinity, km: 0 }
  for (let i = 1; i < linea.length; i++) {
    const [aLat, aLon] = linea[i - 1]
    const [bLat, bLon] = linea[i]
    const tramo = metros(aLat, aLon, bLat, bLon)
    // proyección en coordenadas locales (m)
    const kx = 111320 * Math.cos((aLat * Math.PI) / 180)
    const ky = 110574
    const vx = (bLon - aLon) * kx; const vy = (bLat - aLat) * ky
    const wx = (lon - aLon) * kx; const wy = (lat - aLat) * ky
    const t = Math.max(0, Math.min(1, (vx * wx + vy * wy) / (vx * vx + vy * vy || 1)))
    const d = Math.hypot(wx - t * vx, wy - t * vy)
    if (d < mejor.d) mejor = { d, km: (acumulado + t * tramo) / 1000 }
    acumulado += tramo
  }
  return Math.round(mejor.km * 100) / 100
}

/** Paradas, rutas y unidades base (las mismas que la migración V2) a partir de database/datos/paradas-trolebus.json. */
export function datosBase(datos) {
  const paradas = datos.paradas.map((p, i) => ({
    id: i + 1, codigo: p[0], nombre: p[1], tipo: p[2], orden: i + 1, latitud: p[3], longitud: p[4],
    kmDesdeLabrador: kmEnLinea(datos.lineaSur, p[3], p[4]), capacidad: p[7], sector: p[5], conexiones: p[6] || null, activa: true,
  }))
  const idDe = (c) => paradas.find((p) => p.codigo === c).id
  const rutas = datos.rutas.map((r, i) => ({ id: i + 1, codigo: r[0], nombre: r[1], descripcion: r[2], paradaOrigenId: idDe(r[3]), paradaDestinoId: idDe(r[4]), color: r[5], frecuenciaMin: r[6], horaInicio: r[7] + ':00', horaFin: r[8] + ':00', velocidadKmh: 25, tarifa: 0.35, activa: true }))
  const modelos = ['Yutong ZK6180 eléctrico', 'BYD K11 eléctrico', 'Higer KLQ6180 eléctrico']
  const unidades = Array.from({ length: 46 }, (_, k) => {
    const n = k + 1
    return { id: n, codigo: 'TB-' + String(n).padStart(3, '0'), modelo: modelos[n % 3], capacidad: 180, estado: n % 15 === 0 ? 'MANTENIMIENTO' : 'OPERATIVA', rutaId: (n % rutas.length) + 1, paradaActualId: ((n * 7) % paradas.length) + 1, ocupacion: (n * 37) % 160, anio: 2023 + (n % 3) }
  })
  return { paradas, rutas, unidades, fuente: datos.fuente, lineaSur: datos.lineaSur, lineaNorte: datos.lineaNorte }
}

/**
 * Genera N registros de afluencia (grilla paradas × intervalos 05:30–23:00), igual que MotorSimulacionServiceImpl.
 * @returns {{registros: Array, picos: Array}}
 */
export function simular(paradas, { cantidad = 10000, semilla = 20261202, factorLluvia = 1, fechaBase = new Date() } = {}) {
  const rnd = aleatorio(semilla)
  const activas = paradas.filter((p) => p.activa).sort((a, b) => a.orden - b.orden)
  const intervalos = Math.ceil(cantidad / activas.length)
  const paso = (FIN_SERVICIO - INICIO_SERVICIO) / intervalos
  const inicioDia = inicioDiaQuito(fechaBase)
  const registros = []
  const picos = new Map()
  for (let i = 0; i < intervalos && registros.length < cantidad; i++) {
    const minuto = INICIO_SERVICIO + i * paso
    for (const p of activas) {
      if (registros.length >= cantidad) break
      const personas = personasEn(p.capacidad, p.sector, p.tipo, minuto, factorLluvia, rnd.normal())
      const sentido = sentidoDe(p.sector, minuto, rnd.siguiente())
      const ingresos = Math.round(personas * (0.55 + 0.4 * rnd.siguiente()))
      const salidas = Math.round(personas * (0.3 + 0.6 * rnd.siguiente()))
      registros.push({ id: registros.length + 1, paradaId: p.id, registradoEn: inicioDia + Math.round(minuto * 60000), personasEspera: personas, ingresos, salidas, sentido, fuente: 'SIMULACION', simulacionId: 1, minuto })
      const pct = Math.round((personas * 100) / p.capacidad)
      const prev = picos.get(p.id)
      if (!prev || pct > prev.ocupacionPct) picos.set(p.id, { paradaId: p.id, parada: p.nombre, personas, ocupacionPct: pct, hora: hhmm(minuto) })
    }
  }
  return { registros, picos: [...picos.values()].sort((a, b) => b.ocupacionPct - a.ocupacionPct) }
}

/** Estado del corredor (igual que MovilidadServiceImpl.estado) a partir de un mapa paradaId → personas. */
export function estadoCorredor(paradas, personasPorParada, { minuto, destinoId, lluvia = false, fuente = 'HISTORICO' }) {
  const lista = paradas.filter((p) => p.activa).sort((a, b) => a.orden - b.orden)
  const destino = lista.find((p) => p.id === destinoId) ?? lista[0]
  const enServicio = minuto >= INICIO_SERVICIO && minuto <= FIN_SERVICIO
  const n = lista.length
  const personas = lista.map((p) => (enServicio ? Math.round((personasPorParada.get(p.id) ?? 0) * (lluvia && fuente === 'HISTORICO' ? 1.15 : 1)) : 0))
  const idxD = lista.indexOf(destino)
  const cargaSN = new Array(n); const cargaNS = new Array(n)
  let c = 0
  for (let i = n - 1; i >= 0; i--) { cargaSN[i] = c; c = c * 0.9 + personas[i] * 0.5 }
  c = 0
  for (let i = 0; i < n; i++) { cargaNS[i] = c; c = c * 0.9 + personas[i] * 0.5 }
  const estados = lista.map((p, i) => {
    const pct = p.capacidad ? (personas[i] * 100) / p.capacidad : 0
    let viaje = 0
    if (i !== idxD) {
      const d = Math.min(i, idxD); const h = Math.max(i, idxD)
      let suma = 0
      for (let j = d + 1; j < h; j++) suma += (personas[j] * 100) / lista[j].capacidad
      const inter = h - d - 1
      viaje = minutosViaje(p.kmDesdeLabrador, destino.kmDesdeLabrador, inter, minuto, lluvia, inter ? suma / inter : 0)
    }
    const carga = i > idxD ? cargaSN[i] : cargaNS[i]
    return {
      paradaId: p.id, codigo: p.codigo, nombre: p.nombre, orden: p.orden, tipo: p.tipo, sector: p.sector, latitud: p.latitud, longitud: p.longitud,
      km: p.kmDesdeLabrador, capacidad: p.capacidad, conexiones: p.conexiones, personas: personas[i], ocupacionPct: Math.round(pct), nivel: nivelDe(pct),
      fuente: enServicio ? fuente : 'SIN_SERVICIO', minutosEspera: r1(enServicio ? minutosEspera(pct) : 0), minutosAlDestino: r1(viaje),
      cargaUnidadPct: Math.round(Math.min(160, (carga / BUSES_EN_VENTANA / CAPACIDAD_UNIDAD) * 100)),
    }
  })
  return {
    instante: Date.now(), hora: hhmm(minuto), destinoId: destino.id, destino: destino.nombre, lluvia, clima: null, temperatura: null,
    personasEsperando: personas.reduce((a, b) => a + b, 0), paradasCriticas: estados.filter((e) => e.ocupacionPct >= 100).length, paradas: estados,
  }
}

/** Recomendación de parada (igual que MovilidadServiceImpl.recomendar). */
export function recomendar(corredor, { origenId, lat, lon, radio = 1200 }) {
  const origen = corredor.paradas.find((p) => p.paradaId === origenId)
  if (origen) { lat = origen.latitud; lon = origen.longitud }
  const dist = (e) => metros(lat, lon, e.latitud, e.longitud)
  let cand = corredor.paradas.filter((e) => e.paradaId !== corredor.destinoId && (e.paradaId === origenId || dist(e) <= radio))
  if (!cand.length) cand = corredor.paradas.filter((e) => e.paradaId !== corredor.destinoId).sort((a, b) => dist(a) - dist(b)).slice(0, 3)
  const ordenDestino = corredor.paradas.find((e) => e.paradaId === corredor.destinoId)?.orden ?? 1
  const opciones = cand.map((e) => {
    const m = Math.round(dist(e))
    const caminata = r1(minutosCaminata(m))
    const total = r1(caminata + e.minutosEspera + e.minutosAlDestino)
    const comodidad = Math.max(0, Math.min(100, Math.round(100 - 0.45 * Math.min(e.ocupacionPct, 150) - 0.3 * Math.min(e.cargaUnidadPct, 150))))
    return {
      parada: e, metrosCaminando: m, minutosCaminata: caminata, minutosEspera: e.minutosEspera, minutosViaje: e.minutosAlDestino, minutosTotales: total,
      costo: r1(costo(total, e.ocupacionPct, e.cargaUnidadPct)), comodidad, sentido: e.orden > ordenDestino ? 'SN' : 'NS',
      explicacion: `${m < 30 ? 'Estás en la parada' : `Caminas ${caminata} min (${m} m)`} · ${e.personas} personas esperando (${e.ocupacionPct} %, ${e.nivel.toLowerCase()}) · el trole llega con ~${e.cargaUnidadPct} % de carga · llegas a ${corredor.destino} en ${total} min`,
    }
  }).sort((a, b) => a.costo - b.costo)
  const mejor = opciones[0]
  const actual = opciones.find((o) => o.parada.paradaId === origenId)
  let resumen
  if (mejor.parada.fuente === 'SIN_SERVICIO') resumen = `A las ${corredor.hora} el Trolebús no está en servicio (opera de 05:30 a 23:00).`
  else if (!actual || actual === mejor) resumen = `Tu mejor opción es ${mejor.parada.nombre}: ${mejor.parada.personas} personas esperando (${mejor.parada.ocupacionPct} %) y llegas a ${corredor.destino} en ${Math.round(mejor.minutosTotales)} min.`
  else {
    const menos = actual.parada.ocupacionPct - mejor.parada.ocupacionPct
    const dif = r1(mejor.minutosTotales - actual.minutosTotales)
    resumen = `Te conviene ir a ${mejor.parada.nombre} (${mejor.minutosCaminata} min a pie): ${menos > 0 ? `${menos} puntos menos de ocupación que ${actual.parada.nombre}` : `viajas más cómodo que desde ${actual.parada.nombre}`}${dif <= 0 ? ` y además llegas ${Math.round(-dif)} min antes` : ` a cambio de ${Math.max(1, Math.round(dif))} min más de viaje`}.`
  }
  if (corredor.lluvia) resumen += ' Está lloviendo en Quito: las paradas se llenan más y el trole va más lento.'
  return { origen: origen?.nombre ?? 'Tu ubicación', destino: corredor.destino, hora: corredor.hora, lluvia: corredor.lluvia, mejor, alternativas: opciones, resumen }
}

export function hhmm(minuto) {
  const m = Math.round(minuto)
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
export function minutoQuito(fecha = new Date()) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(fecha)
  return Number(p.find((x) => x.type === 'hour').value) * 60 + Number(p.find((x) => x.type === 'minute').value)
}
/** Medianoche de Quito (UTC−5, sin horario de verano) del día de la fecha dada, en epoch ms. */
export function inicioDiaQuito(fecha = new Date()) {
  const d = new Date(fecha.getTime() - 5 * 3600000)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + 5 * 3600000
}
