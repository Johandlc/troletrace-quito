// Fachada de datos: usa el backend Spring Boot (REST + SOAP) si responde; si no, el modo local.
// Las vistas sólo conocen esta fachada (separación tipo MVC: vista → api → backend/local).
import { http, token, detectarBackend } from './http'
import { localApi } from './local'

const RUTAS = { paradas: 'paradas', rutas: 'rutas', unidades: 'unidades', afluencias: 'afluencias', alertas: 'alertas', clima: 'clima', simulaciones: 'simulaciones', actividad: 'auditoria/actividad', usuarios: 'usuarios', favoritas: 'favoritas', avisos: 'avisos', cargas: 'cargas' }

// El modo local (sin backend) existe para desarrollar y para la demo con `npm run dev`.
// En un build de producción la SPA la sirve Spring Boot, así que si el backend no responde se muestra el error.
export const MODO_LOCAL_PERMITIDO = import.meta.env.DEV || import.meta.env.VITE_MODO_LOCAL === 'true'
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== '')).toString()

export const api = {
  modo: 'local',
  portada: null,
  async init() {
    this.portada = await detectarBackend()
    if (!this.portada && !MODO_LOCAL_PERMITIDO) throw new Error('No se pudo conectar con el servidor de TroleTrace. Intenta de nuevo en unos segundos.')
    this.modo = this.portada ? 'api' : 'local'
    if (this.modo === 'local') localApi.init()
    return this.modo
  },
  get remoto() { return this.modo === 'api' },

  // ---- sesión (sólo modo API)
  /** Login: guarda el JWT y devuelve los datos de la cuenta. */
  async login(username, password) {
    const r = await http.post('/auth/login', { username, password })
    token.guardar(r.token)
    return r.sesion
  },
  async logout() { try { await http.post('/auth/logout') } finally { token.borrar() } },
  /** Sesión guardada: si hay token, se pide /auth/me (si venció, 401 y se borra). */
  sesion() { return token.leer() ? http.get('/auth/me') : Promise.resolve(null) },
  async registro(datos) {
    const r = await http.post('/auth/registro', datos)
    token.guardar(r.token)
    return r.sesion
  },
  /** Validación asíncrona del registro: ¿está libre este nombre de usuario? */
  async usuarioDisponible(username) {
    if (!this.remoto) return !localApi.existeUsuario?.(username)
    const r = await http.get(`/auth/disponible?${qs({ username })}`)
    return r.disponible
  },

  // ---- lo "mío": favoritas y avisos de la cuenta (PostgreSQL; en modo local, este navegador)
  favoritas() { return this.remoto ? http.get('/favoritas/mias') : Promise.resolve(localApi.favoritas()) },
  agregarFavorita(paradaId) { return this.remoto ? http.post('/favoritas/mias', { paradaId }) : Promise.resolve(localApi.agregarFavorita(paradaId)) },
  quitarFavorita(paradaId) { return this.remoto ? http.del(`/favoritas/mias/${paradaId}`) : Promise.resolve(localApi.quitarFavorita(paradaId)) },
  avisos() { return this.remoto ? http.get('/avisos/mios') : Promise.resolve(localApi.avisos()) },
  crearAviso(d) { return this.remoto ? http.post('/avisos/mios', d) : Promise.resolve(localApi.crearAviso(d)) },
  actualizarAviso(id, d) { return this.remoto ? http.patch(`/avisos/mios/${id}`, d) : Promise.resolve(localApi.actualizarAviso(id, d)) },
  eliminarAviso(id) { return this.remoto ? http.del(`/avisos/mios/${id}`) : Promise.resolve(localApi.eliminarAviso(id)) },
  avisoEnviado(id) { return this.remoto ? http.post(`/avisos/mios/${id}/enviado`) : Promise.resolve(localApi.actualizarAviso(id, { ultimoEnvio: Date.now() })) },

  // ---- prueba de estrés con datos válidos (ADMIN): 2 000, 5 000 o 10 000 lecturas, una por petición
  iniciarEstres(cantidad, concurrencia) { return this.remoto ? http.post('/pruebas-estres', { cantidad, concurrencia }) : Promise.resolve().then(() => localApi.iniciarEstres(cantidad, concurrencia)) },
  registrarEstres(id, l) {
    const cuerpo = { fila: l.fila, paradaId: l.paradaId, registradoEn: l.registradoEn, personasEspera: l.personasEspera, ingresos: l.ingresos, salidas: l.salidas, sentido: l.sentido }
    return this.remoto ? http.post(`/pruebas-estres/${id}/registros`, cuerpo) : Promise.resolve().then(() => localApi.registrarEstres(id, cuerpo))
  },
  finalizarEstres(id, metricas) { return this.remoto ? http.put(`/pruebas-estres/${id}/finalizar`, metricas) : Promise.resolve().then(() => localApi.finalizarEstres(id, metricas)) },
  pruebasEstres() { return this.remoto ? http.get('/pruebas-estres') : Promise.resolve(localApi.pruebasEstres()) },
  eliminarPruebaEstres(id) { return this.remoto ? http.del(`/pruebas-estres/${id}`) : Promise.resolve().then(() => localApi.eliminarPruebaEstres(id)) },

  // ---- abordajes: la operación transaccional (unidad + afluencia + abordaje en una sola transacción)
  registrarAbordaje(d) { return this.remoto ? http.post('/abordajes', d) : Promise.resolve().then(() => localApi.registrarAbordaje(d)) },
  abordajes(unidadId, pagina = 0, tamano = 10) { return this.remoto ? http.get(`/abordajes?${qs({ unidadId, pagina, tamano })}`) : Promise.resolve(localApi.abordajes(unidadId, pagina, tamano)) },

  // ---- cargas SOAP masivas (ADMIN): 2 000, 5 000, 10 000 o 100 000 registros
  cargas() { return this.remoto ? http.get('/cargas') : Promise.resolve(localApi.cargas()) },
  carga(id) { return this.remoto ? http.get(`/cargas/${id}`) : Promise.resolve().then(() => localApi.carga(id)) },
  erroresCarga(id, codigo, pagina = 0, tamano = 50) { return this.remoto ? http.get(`/cargas/${id}/errores?${qs({ codigo, pagina, tamano })}`) : Promise.resolve(localApi.erroresCarga(id, codigo, pagina, tamano)) },
  eliminarCarga(id) { return this.remoto ? http.del(`/cargas/${id}`) : Promise.resolve().then(() => localApi.eliminarCarga(id)) },

  // ---- reportes (ADMIN)
  reporte(desde, hasta, fuente) { return this.remoto ? http.get(`/reportes/afluencia?${qs({ desde, hasta, fuente })}`) : Promise.resolve(localApi.reporte(desde, hasta, fuente)) },

  /** Datos en vivo: llama a `alCambiar` cuando llega afluencia nueva. Devuelve la función para desconectarse. */
  escuchar(alCambiar, alEstado) {
    if (!this.remoto) return localApi.escuchar(alCambiar, alEstado)
    let fuente; let cerrado = false; let reintento
    const abrir = () => {
      // EventSource no envía cabeceras: el token va en la URL sólo para este flujo de avisos
      fuente = new EventSource(`/api/v1/eventos?token=${encodeURIComponent(token.leer() ?? '')}`)
      fuente.addEventListener('hola', () => alEstado?.('vivo'))
      fuente.addEventListener('datos', (e) => { try { alCambiar(JSON.parse(e.data)) } catch { alCambiar({}) } })
      fuente.onerror = () => {
        alEstado?.('reconectando')
        fuente.close()
        if (!cerrado) reintento = setTimeout(abrir, 5000)
      }
    }
    abrir()
    return () => { cerrado = true; clearTimeout(reintento); fuente?.close() }
  },

  // ---- movilidad (público)
  estado(minuto, destinoId) {
    return this.remoto ? http.get(`/movilidad/estado?${qs({ minuto, destinoId })}`) : Promise.resolve(localApi.estado(minuto, destinoId))
  },
  recomendacion(p) {
    return this.remoto ? http.get(`/movilidad/recomendacion?${qs(p)}`) : Promise.resolve(localApi.recomendacion(p))
  },
  mapaCalor() { return this.remoto ? http.get('/movilidad/mapa-calor') : Promise.resolve(localApi.mapaCalor()) },
  resumen() { return this.remoto ? http.get('/movilidad/resumen') : Promise.resolve(localApi.resumen()) },

  // ---- CRUD de todas las tablas
  listar(col, params = {}) {
    if (!this.remoto) return Promise.resolve(localApi.listar(col, params))
    const q = col === 'afluencias' ? `?${qs(params)}` : ''
    return http.get(`/${RUTAS[col]}${q}`)
  },
  crear(col, d) { return this.remoto ? http.post(`/${RUTAS[col]}`, d) : Promise.resolve(localApi.crear(col, d)) },
  actualizar(col, id, d) { return this.remoto ? http.patch(`/${RUTAS[col]}/${id}`, d) : Promise.resolve(localApi.actualizar(col, id, d)) },
  eliminar(col, id) { return this.remoto ? http.del(`/${RUTAS[col]}/${id}`) : Promise.resolve(localApi.eliminar(col, id)) },

  // ---- simulación
  ejecutarSimulacion(b) { return this.remoto ? http.post('/simulaciones/ejecutar', b) : Promise.resolve(localApi.ejecutarSimulacion(b)) },
  serie(id, paso = 15) { return this.remoto ? http.get(`/simulaciones/${id}/serie?paso=${paso}`) : Promise.resolve(localApi.serie(id, paso)) },

  // ---- integraciones REST externas (el SOAP lo usa sólo el simulador del sistema externo, otra aplicación)
  sincronizarClima() { return this.remoto ? http.post('/integracion/externa/clima/sincronizar') : localApi.sincronizarClima() },
  sincronizarSensores() { return this.remoto ? http.post('/integracion/externa/sensores/sincronizar') : Promise.resolve(localApi.sincronizarSensores()) },
}
