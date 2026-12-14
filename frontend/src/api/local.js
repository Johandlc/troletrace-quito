// MODO LOCAL: si el backend Spring Boot no está corriendo, la app funciona igual con los mismos datos
// (35 paradas, 4 rutas, 46 unidades) y una simulación de 10 000 registros generada en el navegador con
// el mismo modelo que el backend (lib/modelo.js). Los cambios viven sólo en memoria hasta recargar.
import { CUENTAS_LOCALES } from '../lib/roles'
import { CANTIDADES_ESTRES, validarLectura } from '../lib/estres'
import datos from '../../../database/datos/paradas-trolebus.json'
import { datosBase, simular, estadoCorredor, recomendar, minutoQuito, aleatorio, personasEn, sentidoDe, INICIO_SERVICIO, FIN_SERVICIO } from '../lib/modelo'

const db = { paradas: [], rutas: [], unidades: [], afluencias: [], alertas: [], clima: [], simulaciones: [], actividad: [], favoritas: [], avisos: [], cargas: [], cargaErrores: [], pruebas: [], abordajes: [] }
let secuencia = 100000
const ahora = () => Date.now()
const registrar = (texto, tono = 'neutral') => db.actividad.unshift({ id: 'A-' + (secuencia++).toString(36), fecha: ahora(), texto, tono, usuario: 'local' })

function ejecutarSimulacion({ cantidad = 10000, semilla = 20261202, factorLluvia = 1, nombre } = {}) {
  const t0 = performance.now()
  const id = db.simulaciones.reduce((m, s) => Math.max(m, s.id), 0) + 1
  db.afluencias = db.afluencias.filter((a) => a.fuente !== 'SIMULACION')
  db.alertas = db.alertas.filter((a) => !a.mensaje.startsWith('[SIM]'))
  db.simulaciones = []
  const { registros, picos } = simular(db.paradas, { cantidad, semilla, factorLluvia })
  registros.forEach((r) => { r.id = secuencia++; r.simulacionId = id; r.creadoEn = ahora() })
  db.afluencias.push(...registros)
  let alertas = 0
  for (const p of picos) {
    if (p.ocupacionPct < 95) break
    db.alertas.push({ id: secuencia++, paradaId: p.paradaId, nivel: p.ocupacionPct >= 100 ? 'CRITICA' : 'ALTA', mensaje: `[SIM] ${p.parada}: ${p.personas} personas esperando a las ${p.hora} (${p.ocupacionPct} % de capacidad)`, ocupacionPct: p.ocupacionPct, atendida: false, creadoEn: ahora() })
    alertas++
  }
  const sim = { id, nombre: nombre || `Simulación ${cantidad} registros (navegador)`, cantidad, semilla, fechaBase: new Date().toISOString().slice(0, 10), factorLluvia, estado: 'COMPLETADA', registrosGenerados: registros.length, duracionMs: Math.round(performance.now() - t0), creadoEn: ahora() }
  db.simulaciones.push(sim)
  registrar(`Simulación ejecutada: ${registros.length} registros de afluencia`, 'int')
  const suma = registros.reduce((a, r) => a + r.personasEspera, 0)
  return { simulacion: sim, alertasGeneradas: alertas, promedioPersonas: Math.round((suma / registros.length) * 10) / 10, maximoPersonas: Math.max(...registros.map((r) => r.personasEspera)), picos }
}

const minutoDe = (ts) => minutoQuito(new Date(ts))
function lluvia() {
  const c = db.clima[0]
  return !!c && ahora() - c.registradoEn < 3 * 3600000 && ((c.precipitacion ?? 0) >= 0.3 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(c.codigoTiempo))
}

function estado(minuto, destinoId) {
  const actual = minutoQuito()
  const m = minuto ?? actual
  const reales = new Map()
  let fuente = 'HISTORICO'
  if (m === actual) {
    const desde = ahora() - 20 * 60000
    for (const a of db.afluencias) {
      if (a.registradoEn >= desde && a.registradoEn <= ahora() + 60000) {
        const prev = reales.get(a.paradaId)
        if (!prev || a.registradoEn > prev.registradoEn) reales.set(a.paradaId, a)
      }
    }
  }
  const suma = new Map(); const n = new Map()
  for (const a of db.afluencias) {
    if (Math.abs((a.minuto ?? minutoDe(a.registradoEn)) - m) <= 20) {
      suma.set(a.paradaId, (suma.get(a.paradaId) ?? 0) + a.personasEspera)
      n.set(a.paradaId, (n.get(a.paradaId) ?? 0) + 1)
    }
  }
  const personas = new Map()
  for (const p of db.paradas) {
    const r = reales.get(p.id)
    personas.set(p.id, r ? r.personasEspera : n.get(p.id) ? suma.get(p.id) / n.get(p.id) : 0)
  }
  if (reales.size) fuente = [...reales.values()].some((r) => r.fuente !== 'SIMULACION') ? 'TIEMPO_REAL' : 'SIMULADO'
  const c = db.clima[0]
  return { ...estadoCorredor(db.paradas, personas, { minuto: m, destinoId, lluvia: lluvia(), fuente }), clima: c?.descripcion ?? null, temperatura: c?.temperatura ?? null }
}

const COLS = { paradas: 'paradas', rutas: 'rutas', unidades: 'unidades', afluencias: 'afluencias', alertas: 'alertas', clima: 'clima', simulaciones: 'simulaciones', actividad: 'actividad', favoritas: 'favoritas', avisos: 'avisos', usuarios: 'usuarios', cargas: 'cargas' }

// Modo local: favoritas y avisos de la cuenta en este navegador; eventos en vivo dentro de la pestaña.
const oyentes = new Set()
const avisar = (d) => oyentes.forEach((f) => f(d))
const publico = ({ _vistos, histograma, rechazos, ...x }) => ({ ...x, rechazosPorCodigo: { ...x.rechazosPorCodigo } }) // eslint-disable-line no-unused-vars
const usuarioLocal = () => { try { return JSON.parse(sessionStorage.getItem('troletrace.sesion'))?.username ?? 'anonimo' } catch { return 'anonimo' } }
const leerLS = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? [] } catch { return [] } }
const guardarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* modo privado */ } }
const claveFav = () => `troletrace.local.favoritas.${usuarioLocal()}`
const claveAvi = () => `troletrace.local.avisos.${usuarioLocal()}`
const dia = (iso, fin) => new Date(`${iso}T${fin ? '23:59:59' : '00:00:00'}-05:00`).getTime()

export const localApi = {
  init() {
    const base = datosBase(datos)
    Object.assign(db, { paradas: base.paradas, rutas: base.rutas, unidades: base.unidades })
    ejecutarSimulacion()
  },
  estado: (minuto, destinoId) => estado(minuto, destinoId),
  recomendacion: ({ origenId, lat, lon, destinoId, minuto, radio }) => recomendar(estado(minuto, destinoId), { origenId, lat, lon, radio }),
  mapaCalor() {
    const horas = Array.from({ length: 18 }, (_, i) => i + 5)
    const acc = new Map()
    for (const a of db.afluencias) {
      const h = Math.floor((a.minuto ?? minutoDe(a.registradoEn)) / 60)
      const k = a.paradaId + ':' + h
      const v = acc.get(k) ?? [0, 0]
      v[0] += a.personasEspera; v[1]++
      acc.set(k, v)
    }
    const filas = [...db.paradas].sort((a, b) => a.orden - b.orden).map((p) => ({
      paradaId: p.id, nombre: p.nombre, orden: p.orden,
      ocupacionPct: horas.map((h) => { const v = acc.get(p.id + ':' + h); return v ? Math.round((v[0] / v[1]) * 100 / p.capacidad) : 0 }),
    }))
    return { horas, filas }
  },
  resumen() {
    const e = estado()
    const peor = [...e.paradas].sort((a, b) => b.ocupacionPct - a.ocupacionPct)[0]
    return {
      registrosAfluencia: db.afluencias.length, paradasActivas: e.paradas.length, rutasActivas: db.rutas.filter((r) => r.activa).length,
      unidadesOperativas: db.unidades.filter((u) => u.estado === 'OPERATIVA').length, alertasPendientes: db.alertas.filter((a) => !a.atendida).length,
      personasEsperando: e.personasEsperando, paradaMasCongestionada: peor?.nombre, ocupacionMaximaPct: peor?.ocupacionPct ?? 0,
      clima: e.clima, temperatura: e.temperatura, ultimaSimulacionId: db.simulaciones.at(-1)?.id ?? null,
    }
  },
  ejecutarSimulacion(b) { const r = ejecutarSimulacion(b); avisar({ tipo: 'simulacion', registros: r.simulacion.registrosGenerados, fuente: 'SIMULACION' }); return r },
  serie(id, paso = 15) {
    const acc = new Map()
    for (const a of db.afluencias) {
      if (a.simulacionId !== id) continue
      const m = Math.floor((a.minuto ?? minutoDe(a.registradoEn)) / paso) * paso
      const k = m + ':' + a.paradaId
      const v = acc.get(k) ?? [m, a.paradaId, 0, 0]
      v[2] += a.personasEspera; v[3]++
      acc.set(k, v)
    }
    return [...acc.values()].map(([minuto, paradaId, s, n]) => ({ minuto, paradaId, personas: Math.round(s / n) })).sort((a, b) => a.minuto - b.minuto || a.paradaId - b.paradaId)
  },
  // ---------------------------------------------------------------- CRUD genérico en memoria
  listar(col, { pagina = 0, tamano = 50, paradaId, fuente } = {}) {
    let lista = db[COLS[col]]
    if (col === 'afluencias') {
      lista = lista.filter((a) => (!paradaId || a.paradaId === paradaId) && (!fuente || a.fuente === fuente)).sort((a, b) => b.registradoEn - a.registradoEn)
      return { contenido: lista.slice(pagina * tamano, (pagina + 1) * tamano).map(({ minuto, ...r }) => r), total: lista.length, pagina, tamano }
    }
    if (col === 'paradas') return [...lista].sort((a, b) => a.orden - b.orden)
    return [...lista]
  },
  // ---------------------------------------------------------------- cargas SOAP simuladas (modo local)
  // ---------------------------------------------------------------- abordaje (modo local: misma regla que el backend)
  registrarAbordaje(d) {
    const u = db.unidades.find((x) => x.id === d.unidadId)
    const p = db.paradas.find((x) => x.id === d.paradaId)
    const conflicto = (m) => Object.assign(new Error(m), { status: 409 })
    if (!u) throw Object.assign(new Error(`No existe la unidad ${d.unidadId}`), { status: 404 })
    if (!p) throw Object.assign(new Error(`No existe la parada ${d.paradaId}`), { status: 404 })
    if (u.estado !== 'OPERATIVA') throw conflicto(`La unidad ${u.codigo} está ${u.estado.toLowerCase().replace('_', ' ')}: no puede recoger pasajeros`)
    if (d.bajan > u.ocupacion) throw conflicto(`En la unidad ${u.codigo} van ${u.ocupacion} personas: no pueden bajar ${d.bajan}`)
    const despues = u.ocupacion - d.bajan + d.suben
    if (despues > u.capacidad) throw conflicto(`La unidad ${u.codigo} no tiene cupo: lleva ${u.ocupacion} de ${u.capacidad} y sólo caben ${u.capacidad - u.ocupacion + d.bajan} más`)
    const ruta = db.rutas.find((r) => r.id === u.rutaId)
    const antes = u.ocupacion
    u.ocupacion = despues; u.paradaActualId = p.id
    const a = { id: secuencia++, paradaId: p.id, registradoEn: ahora(), minuto: minutoDe(ahora()), personasEspera: d.quedanEsperando, ingresos: d.suben, salidas: d.bajan, sentido: d.sentido, fuente: 'MANUAL', creadoEn: ahora() }
    db.afluencias.push(a)
    const ab = { id: db.abordajes.length + 1, unidadId: u.id, unidad: u.codigo, paradaId: p.id, parada: p.nombre, afluenciaId: a.id, suben: d.suben, bajan: d.bajan, quedanEsperando: d.quedanEsperando, ocupacionAntes: antes, ocupacionDespues: despues, capacidadUnidad: u.capacidad, tarifaCobrada: Math.round(d.suben * (ruta?.tarifa ?? 0.35) * 100) / 100, sentido: d.sentido, alertaAbierta: d.quedanEsperando >= p.capacidad, registradoEn: ahora() }
    db.abordajes.unshift(ab)
    registrar(`Abordaje #${ab.id}: ${u.codigo} en ${p.nombre} (+${d.suben} / −${d.bajan})`, 'int')
    avisar({ tipo: 'afluencia', registros: 1, fuente: 'MANUAL' })
    return { ...ab }
  },
  abordajes(unidadId, pagina = 0, tamano = 10) {
    const l = db.abordajes.filter((x) => !unidadId || x.unidadId === unidadId)
    return { contenido: l.slice(pagina * tamano, (pagina + 1) * tamano), total: l.length, pagina, tamano }
  },
  existeUsuario(username) {
    let extra = []
    try { extra = JSON.parse(localStorage.getItem('troletrace.local.cuentas') ?? '[]') } catch { /* nada */ }
    return [...CUENTAS_LOCALES, ...extra].some((c) => c.username === String(username).trim().toLowerCase())
  },
  cargas: () => db.cargas.map((c) => ({ ...c })),
  carga(id) {
    const c = db.cargas.find((x) => x.id === id)
    if (!c) throw new Error(`No existe la carga #${id}`)
    const porCodigo = {}
    for (const e of db.cargaErrores) if (e.cargaId === id) porCodigo[e.codigo] = (porCodigo[e.codigo] ?? 0) + 1
    return { ...c, erroresPorCodigo: Object.fromEntries(Object.entries(porCodigo).sort((a, b) => b[1] - a[1])) }
  },
  erroresCarga(id, codigo, pagina = 0, tamano = 50) {
    const l = db.cargaErrores.filter((e) => e.cargaId === id && (!codigo || e.codigo === codigo))
    return { contenido: l.slice(pagina * tamano, (pagina + 1) * tamano), total: l.length, pagina, tamano }
  },
  eliminarCarga(id) {
    const c = db.cargas.find((x) => x.id === id)
    if (c?.estado === 'EN_PROCESO') throw new Error('La carga sigue en proceso; espera a que termine')
    db.cargas = db.cargas.filter((x) => x.id !== id)
    db.afluencias = db.afluencias.filter((a) => a.cargaId !== id)
    db.cargaErrores = db.cargaErrores.filter((e) => e.cargaId !== id)
    avisar({ tipo: 'carga', registros: 0 })
  },

  // ---------------------------------------------------------------- lo de cada cuenta
  favoritas: () => leerLS(claveFav()),
  agregarFavorita(paradaId) {
    const l = leerLS(claveFav())
    if (l.some((f) => f.paradaId === paradaId)) return l.find((f) => f.paradaId === paradaId)
    if (l.length >= 8) throw new Error('Puedes guardar hasta 8 paradas favoritas')
    const f = { id: secuencia++, paradaId, creadoEn: ahora() }
    guardarLS(claveFav(), [...l, f])
    return f
  },
  quitarFavorita(paradaId) { guardarLS(claveFav(), leerLS(claveFav()).filter((f) => f.paradaId !== paradaId)) },
  avisos: () => leerLS(claveAvi()),
  crearAviso(d) {
    const l = leerLS(claveAvi())
    if (l.length >= 10) throw new Error('Puedes tener hasta 10 avisos')
    if (!!d.horaDesde !== !!d.horaHasta || (d.horaDesde && d.horaDesde >= d.horaHasta)) throw new Error('La hora de inicio debe ser anterior a la de fin')
    const a = { activo: true, ...d, id: secuencia++, creadoEn: ahora() }
    guardarLS(claveAvi(), [...l, a])
    return a
  },
  actualizarAviso(id, d) {
    const l = leerLS(claveAvi()).map((a) => (a.id === id ? { ...a, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v != null)) } : a))
    guardarLS(claveAvi(), l)
    return l.find((a) => a.id === id)
  },
  eliminarAviso(id) { guardarLS(claveAvi(), leerLS(claveAvi()).filter((a) => a.id !== id)) },
  escuchar(alCambiar, alEstado) {
    oyentes.add(alCambiar)
    alEstado?.('vivo')
    return () => oyentes.delete(alCambiar)
  },
  reporte(desde, hasta, fuente) {
    const ini = dia(desde); const fin = dia(hasta, true)
    const filas = db.afluencias.filter((a) => a.registradoEn >= ini && a.registradoEn <= fin && (!fuente || a.fuente === fuente))
    const porParada = [...db.paradas].sort((a, b) => a.orden - b.orden).map((p) => {
      const l = filas.filter((a) => a.paradaId === p.id)
      const suma = l.reduce((t, a) => t + a.personasEspera, 0)
      return { paradaId: p.id, codigo: p.codigo, nombre: p.nombre, orden: p.orden, registros: l.length, promedio: l.length ? Math.round((suma / l.length) * 10) / 10 : 0,
        maximo: l.reduce((m, a) => Math.max(m, a.personasEspera), 0), ocupacionMediaPct: l.length ? Math.round((suma / l.length / p.capacidad) * 1000) / 10 : 0,
        alertas: db.alertas.filter((x) => x.paradaId === p.id && x.creadoEn >= ini && x.creadoEn <= fin).length }
    })
    const horas = new Map()
    for (const a of filas) {
      const h = Math.floor((a.minuto ?? minutoDe(a.registradoEn)) / 60)
      const v = horas.get(h) ?? [0, 0]; v[0] += a.personasEspera; v[1]++; horas.set(h, v)
    }
    const fuentes = new Map()
    for (const a of filas) fuentes.set(a.fuente, (fuentes.get(a.fuente) ?? 0) + 1)
    return { desde, hasta, fuente: fuente || null, registros: filas.length, alertas: db.alertas.filter((x) => x.creadoEn >= ini && x.creadoEn <= fin).length, porParada,
      porHora: [...horas.entries()].sort((a, b) => a[0] - b[0]).map(([hora, [s, n]]) => ({ hora, promedioPersonas: Math.round((s / n) * 10) / 10, registros: n })),
      porFuente: [...fuentes.entries()].sort((a, b) => b[1] - a[1]).map(([f, n]) => ({ fuente: f, registros: n })) }
  },
  crear(col, d) {
    const fila = { ...d, id: col === 'actividad' ? 'A-' + (secuencia++).toString(36) : secuencia++, creadoEn: ahora() }
    if (col === 'afluencias') { fila.registradoEn ??= ahora(); fila.fuente ??= 'MANUAL'; fila.sentido ??= 'SN' }
    if (col === 'paradas' || col === 'rutas') fila.activa ??= true
    db[COLS[col]].push(fila)
    if (col !== 'actividad') registrar(`Registro creado en ${col}: #${fila.id}`, 'int')
    if (col === 'afluencias') setTimeout(() => avisar({ tipo: 'afluencia', paradaId: fila.paradaId, registros: 1, fuente: fila.fuente }), 0)
    return fila
  },
  actualizar(col, id, patch) {
    const f = db[COLS[col]].find((x) => x.id === id)
    if (!f) throw new Error('No existe el registro ' + id)
    for (const [k, v] of Object.entries(patch)) if (v != null) f[k] = v
    f.actualizadoEn = ahora()
    return f
  },
  eliminar(col, id) {
    if (col === 'cargas') return this.eliminarCarga(id)
    db[COLS[col]] = db[COLS[col]].filter((x) => x.id !== id)
    if (col === 'paradas') db.afluencias = db.afluencias.filter((a) => a.paradaId !== id)
    if (col !== 'actividad') registrar(`Registro eliminado en ${col}: #${id}`, 'danger')
  },
  // ---------------------------------------------------------------- integraciones (desde el navegador)
  async sincronizarClima() {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=-0.2201&longitude=-78.5123&current=temperature_2m,precipitation,weather_code&hourly=precipitation_probability&forecast_days=1&timezone=America%2FGuayaquil'
    const j = await (await fetch(url)).json()
    const c = j.current
    const idx = j.hourly.time.findIndex((t) => t.slice(0, 13) === c.time.slice(0, 13))
    const w = c.weather_code
    const desc = w == null ? 'Sin dato' : w === 0 ? 'Despejado' : w <= 3 ? 'Parcialmente nublado' : w <= 48 ? 'Neblina' : w <= 57 ? 'Llovizna' : w <= 67 ? 'Lluvia' : w <= 77 ? 'Granizo / nieve' : w <= 82 ? 'Chubascos' : 'Tormenta eléctrica'
    const fila = { id: secuencia++, registradoEn: new Date(c.time + ':00-05:00').getTime(), temperatura: c.temperature_2m, precipitacion: c.precipitation, probabilidadLluvia: idx >= 0 ? j.hourly.precipitation_probability[idx] : null, codigoTiempo: w, descripcion: desc, fuente: 'Open-Meteo', creadoEn: ahora() }
    db.clima.unshift(fila)
    registrar(`Clima de Quito sincronizado (Open-Meteo): ${desc}, ${c.temperature_2m} °C`, 'ext')
    return fila
  },
  sincronizarSensores() {
    const t0 = performance.now()
    const m = minutoQuito()
    const rnd = aleatorio(Math.floor(ahora() / 60000))
    const ts = Math.floor(ahora() / 60000) * 60000
    const errores = []
    let guardados = 0
    for (const p of db.paradas.filter((x) => x.activa)) {
      if (db.afluencias.some((a) => a.paradaId === p.id && a.registradoEn === ts && a.fuente === 'API_EXTERNA')) { errores.push(`CNT-${p.codigo}: lectura repetida (ya guardada)`); continue }
      const espera = personasEn(p.capacidad, p.sector, p.tipo, m, 1, rnd.normal())
      db.afluencias.push({ id: secuencia++, paradaId: p.id, registradoEn: ts, personasEspera: espera, ingresos: Math.round(espera * 0.7), salidas: Math.round(espera * 0.5), sentido: sentidoDe(p.sector, m, rnd.siguiente()), fuente: 'API_EXTERNA', simulacionId: null, minuto: m })
      guardados++
    }
    errores.push("CNT-TR-99: parada desconocida 'TR-99'")
    registrar(`API de sensores (simulada en el navegador): ${guardados} lecturas guardadas`, 'ext')
    return { fuente: 'Contadores Andinos S.A. (simulado en el navegador)', recibidos: guardados + errores.length, guardados, rechazados: errores.length, errores, duracionMs: Math.round(performance.now() - t0), fueraDeServicio: m < INICIO_SERVICIO || m > FIN_SERVICIO }
  },
}
