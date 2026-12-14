// MODO LOCAL: si el backend Spring Boot no está corriendo, la app funciona igual con los mismos datos
// (35 paradas, 4 rutas, 46 unidades) y una simulación de 10 000 registros generada en el navegador con
// el mismo modelo que el backend (lib/modelo.js). Los cambios viven sólo en memoria hasta recargar.
import { CANTIDADES, generador, validar } from '../lib/cargaSoap'
import { CANTIDADES_ESTRES, validarLectura } from '../lib/estres'
import datos from '../../../database/datos/paradas-trolebus.json'
import { datosBase, simular, estadoCorredor, recomendar, minutoQuito, aleatorio, personasEn, sentidoDe, INICIO_SERVICIO, FIN_SERVICIO } from '../lib/modelo'

const db = { paradas: [], rutas: [], unidades: [], afluencias: [], alertas: [], clima: [], simulaciones: [], actividad: [], favoritas: [], avisos: [], cargas: [], cargaErrores: [], pruebas: [] }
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
  simularCargaSoap(cantidad, porcentajeErrores = 5) {
    if (!CANTIDADES.includes(cantidad)) throw new Error('La cantidad debe ser 2000, 5000, 10000 o 100000')
    if (db.cargas.some((c) => c.estado === 'EN_PROCESO')) throw new Error('Ya hay una carga en proceso; espera a que termine')
    const c = { id: db.cargas.reduce((m, x) => Math.max(m, x.id), 0) + 1, tipo: 'SOAP_SIMULADO', solicitados: cantidad, procesados: 0, guardados: 0, rechazados: 0, porcentajeErrores, estado: 'EN_PROCESO', mensaje: null, iniciadoEn: ahora(), terminadoEn: null, duracionMs: null }
    db.cargas.unshift(c)
    const porCodigo = new Map(db.paradas.map((p) => [p.codigo.toUpperCase(), p]))
    const siguiente = generador(db.paradas.filter((p) => p.activa), porcentajeErrores, c.id * 7919 + cantidad)
    const vistos = new Set()
    const t0 = performance.now()
    const lote = () => { // 1 000 registros por "sobre", como el backend
      try {
        const hasta = Math.min(cantidad, c.procesados + 1000)
        for (let fila = c.procesados + 1; fila <= hasta; fila++) {
          const reg = siguiente()
          const error = validar(reg, porCodigo, vistos)
          if (error) {
            db.cargaErrores.push({ id: secuencia++, cargaId: c.id, fila, codigoParada: reg.codigoParada, paradaId: porCodigo.get((reg.codigoParada || '').toUpperCase())?.id ?? null, ...error, creadoEn: ahora() })
            c.rechazados++
          } else {
            const p = porCodigo.get(reg.codigoParada.toUpperCase())
            db.afluencias.push({ id: secuencia++, paradaId: p.id, registradoEn: reg.fecha, minuto: minutoDe(reg.fecha), personasEspera: reg.personas, ingresos: 0, salidas: 0, sentido: reg.sentido, fuente: 'SOAP', cargaId: c.id, creadoEn: ahora() })
            c.guardados++
          }
          c.procesados = fila
        }
        if (c.procesados < cantidad) return setTimeout(lote, 0)
        c.estado = c.rechazados ? 'CON_ERRORES' : 'COMPLETADA'
        c.mensaje = `${c.guardados} registros guardados y ${c.rechazados} rechazados`
      } catch (e) {
        c.estado = 'FALLIDA'
        c.mensaje = `La carga se detuvo: ${e.message}. Se guardaron ${c.guardados} de ${cantidad} registros.`
      }
      c.terminadoEn = ahora(); c.duracionMs = Math.round(performance.now() - t0)
      registrar(`Carga SOAP #${c.id}: ${c.mensaje}`, c.estado === 'FALLIDA' ? 'danger' : 'ext')
      avisar({ tipo: 'carga', registros: c.guardados, fuente: 'SOAP' })
    }
    setTimeout(lote, 0)
    return { ...c }
  },
  // ---------------------------------------------------------------- prueba de estrés (modo local: sin red, mide el navegador)
  iniciarEstres(cantidad, concurrencia) {
    if (!CANTIDADES_ESTRES.includes(cantidad)) throw new Error('La prueba de estrés admite 2 000, 5 000 o 10 000 lecturas')
    if (db.pruebas.some((x) => x.estado === 'EN_PROCESO')) throw new Error('Ya hay una prueba de estrés en curso; espera a que termine')
    const id = Math.max(0, ...db.pruebas.map((x) => x.id), ...db.cargas.map((x) => x.id)) + 1
    const pr = { id, solicitados: cantidad, guardados: 0, rechazados: 0, estado: 'EN_PROCESO', mensaje: null, iniciadoEn: ahora(), terminadoEn: null, concurrencia, rechazosPorCodigo: {}, _vistos: new Set() }
    db.pruebas.unshift(pr)
    registrar(`Prueba de estrés #${id} iniciada: ${cantidad} lecturas, ${concurrencia} a la vez`, 'int')
    return publico(pr)
  },
  registrarEstres(id, l) {
    const pr = db.pruebas.find((x) => x.id === id)
    if (!pr || pr.estado !== 'EN_PROCESO') throw Object.assign(new Error(`La prueba #${id} ya terminó`), { status: 422 })
    const p = db.paradas.find((x) => x.id === l.paradaId)
    let m = validarLectura(l, p)
    const clave = `${l.paradaId}|${Math.floor(l.registradoEn / 300000)}`
    if (!m && pr._vistos.has(clave)) m = { codigo: 'DUPLICADO', mensaje: `Ya llegó una lectura de ${p.nombre} para ese intervalo` }
    if (m) {
      pr.rechazados++
      pr.rechazosPorCodigo[m.codigo] = (pr.rechazosPorCodigo[m.codigo] ?? 0) + 1
      throw Object.assign(new Error(m.mensaje), { status: 422, data: { codigo: m.codigo } })
    }
    pr._vistos.add(clave)
    const a = { id: secuencia++, paradaId: p.id, registradoEn: l.registradoEn, minuto: minutoDe(l.registradoEn), personasEspera: l.personasEspera, ingresos: l.ingresos, salidas: l.salidas, sentido: l.sentido, fuente: 'MODELO', cargaId: id, creadoEn: ahora() }
    db.afluencias.push(a)
    pr.guardados++
    return { id: a.id }
  },
  finalizarEstres(id, m) {
    const pr = db.pruebas.find((x) => x.id === id)
    if (!pr) throw new Error(`No existe la prueba #${id}`)
    if (pr.estado !== 'EN_PROCESO') return publico(pr)
    const guardadas = db.afluencias.filter((a) => a.cargaId === id)
    Object.assign(pr, m, {
      verificadosBd: guardadas.length,
      diasCubiertos: new Set(guardadas.map((a) => Math.floor((a.registradoEn - 5 * 3600000) / 86400000))).size,
      paradasCubiertas: new Set(guardadas.map((a) => a.paradaId)).size,
      peticionesPorSeg: m.duracionMs > 0 ? Math.round((m.peticionesOk * 100000) / m.duracionMs) / 100 : null,
      estado: guardadas.length === pr.solicitados && !pr.rechazados ? 'COMPLETADA' : guardadas.length ? 'CON_ERRORES' : 'FALLIDA',
      terminadoEn: ahora(),
    })
    pr.erroresHttp = Object.entries(m.erroresHttp ?? {}).map(([k, v]) => `${k}: ${v}`).join(', ') || null
    pr.mensaje = `${m.cancelada ? 'Detenida a mitad de camino. ' : ''}${guardadas.length} de ${pr.solicitados} lecturas guardadas y verificadas (modo local, en la memoria del navegador)`
    registrar(`Prueba de estrés #${id}: ${pr.mensaje}`, pr.estado === 'COMPLETADA' ? 'ok' : 'warn')
    avisar({ tipo: 'carga', registros: guardadas.length, fuente: 'MODELO' })
    return publico(pr)
  },
  pruebasEstres: () => db.pruebas.map(publico),
  eliminarPruebaEstres(id) {
    const pr = db.pruebas.find((x) => x.id === id)
    if (pr?.estado === 'EN_PROCESO') throw new Error('La prueba sigue en curso; espera a que termine o detenla')
    db.pruebas = db.pruebas.filter((x) => x.id !== id)
    db.afluencias = db.afluencias.filter((a) => a.cargaId !== id)
    avisar({ tipo: 'carga', registros: 0 })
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
