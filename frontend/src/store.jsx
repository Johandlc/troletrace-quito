// Estado global de la SPA (patrón tipo MVC: aquí el "modelo" de la vista; el acceso a datos está en api/).
// Sesión y rol: con backend vienen del JWT (login → token → /auth/me); en modo local se usan las cuentas de prueba.
// Favoritas y avisos se guardan en PostgreSQL (tablas parada_favorita y aviso) para cada cuenta.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { notifications } from '@mantine/notifications'
import { api } from './api'
import { alSesionVencida } from './api/http'
import { CUENTAS_LOCALES, ROLES, puedeVer } from './lib/roles'

const Ctx = createContext(null)
const CLAVE_LOCAL = 'troletrace.sesion'

function sesionLocal(c) {
  const iniciales = c.nombre.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return { username: c.username, nombre: c.nombre, iniciales, rol: c.rol, rolDescripcion: ROLES[c.rol].nombre }
}
const cuentasLocales = () => { try { return [...CUENTAS_LOCALES, ...JSON.parse(localStorage.getItem('troletrace.local.cuentas') ?? '[]')] } catch { return CUENTAS_LOCALES } }

export function StoreProvider({ children }) {
  const [listo, setListo] = useState(false)
  const [errorConexion, setErrorConexion] = useState(null)
  const [modo, setModo] = useState('local')
  const [sesion, setSesion] = useState(null)
  const [paradas, setParadas] = useState([])
  const [rutas, setRutas] = useState([])
  const [favoritas, setFavoritas] = useState([]) // [{ id, paradaId }]
  const [avisos, setAvisos] = useState([])
  const [vivo, setVivo] = useState('desconectado') // estado de la conexión en vivo (SSE)
  const [version, setVersion] = useState(0) // sube cuando cambian datos → las vistas recargan
  const espera = useRef(null)

  const avisar = useCallback((mensaje, tipo = 'ok') => {
    notifications.show({ message: mensaje, color: tipo === 'error' ? 'red' : tipo === 'info' ? 'blue' : 'quito', withBorder: true })
  }, [])

  const cargarCatalogos = useCallback(async () => {
    const [p, r, f, a] = await Promise.all([api.listar('paradas'), api.listar('rutas'), api.favoritas().catch(() => []), api.avisos().catch(() => [])])
    setParadas(p); setRutas(r); setFavoritas(f); setAvisos(a)
  }, [])

  const iniciar = useCallback(async () => {
    setErrorConexion(null)
    try {
      const m = await api.init()
      setModo(m)
      let s = null
      if (m === 'api') {
        try { s = await api.sesion() } catch { s = null }
      } else {
        try { s = JSON.parse(sessionStorage.getItem(CLAVE_LOCAL)) } catch { s = null }
      }
      setSesion(s)
      if (s) await cargarCatalogos().catch(() => {})
    } catch (e) {
      setErrorConexion(e.message)
    } finally {
      setListo(true)
    }
  }, [cargarCatalogos])
  useEffect(() => { iniciar() }, [iniciar])

  // El interceptor avisa cuando el token venció o fue rechazado (401): se vuelve al login.
  useEffect(() => {
    alSesionVencida(() => {
      setSesion(null)
      notifications.show({ message: 'Tu sesión terminó: vuelve a iniciar sesión', color: 'blue', withBorder: true })
    })
    return () => alSesionVencida(null)
  }, [])

  // Datos en vivo: cuando el backend avisa que llegó afluencia, las vistas recargan (agrupado cada 1,5 s).
  useEffect(() => {
    if (!sesion) return undefined
    return api.escuchar(() => {
      clearTimeout(espera.current)
      espera.current = setTimeout(() => setVersion((v) => v + 1), 1500)
    }, setVivo)
  }, [sesion, modo])

  const refrescar = useCallback(async () => {
    await cargarCatalogos()
    setVersion((v) => v + 1)
  }, [cargarCatalogos])

  const entrarCon = useCallback(async (s, saludo) => {
    if (modo === 'local') sessionStorage.setItem(CLAVE_LOCAL, JSON.stringify(s))
    await cargarCatalogos().catch(() => {})
    setSesion(s)
    avisar(saludo ?? `Hola, ${s.nombre ?? s.username}`)
    return s
  }, [modo, cargarCatalogos, avisar])

  const login = useCallback(async (u, c) => {
    if (modo === 'api') return entrarCon(await api.login(u, c))
    const cuenta = cuentasLocales().find((x) => x.username === u.trim().toLowerCase() && x.password === c)
    if (!cuenta) throw new Error('Usuario o contraseña incorrectos')
    return entrarCon(sesionLocal(cuenta))
  }, [modo, entrarCon])

  /** Crear cuenta de pasajero (rol USUARIO) e iniciar sesión. */
  const registrar = useCallback(async (datos) => {
    if (modo === 'api') return entrarCon(await api.registro(datos), `Cuenta creada. Bienvenido, ${datos.nombre.split(' ')[0]}`)
    const lista = cuentasLocales()
    if (lista.some((x) => x.username === datos.username.toLowerCase())) throw new Error(`El usuario '${datos.username}' ya existe`)
    const nueva = { username: datos.username.toLowerCase(), password: datos.password, rol: 'USUARIO', nombre: datos.nombre }
    localStorage.setItem('troletrace.local.cuentas', JSON.stringify([...lista.filter((x) => !CUENTAS_LOCALES.includes(x)), nueva]))
    return entrarCon(sesionLocal(nueva), `Cuenta creada. Bienvenido, ${datos.nombre.split(' ')[0]}`)
  }, [modo, entrarCon])

  const logout = useCallback(async () => {
    if (modo === 'api') await api.logout().catch(() => {})
    sessionStorage.removeItem(CLAVE_LOCAL)
    setSesion(null)
    setParadas([]); setRutas([]); setFavoritas([]); setAvisos([])
    avisar('Sesión cerrada', 'info')
  }, [modo, avisar])

  const alternarFavorita = useCallback(async (paradaId) => {
    const ya = favoritas.some((f) => f.paradaId === paradaId)
    try {
      if (ya) await api.quitarFavorita(paradaId)
      else await api.agregarFavorita(paradaId)
      setFavoritas(await api.favoritas())
      return !ya
    } catch (e) {
      avisar(e.message, 'error')
      return ya
    }
  }, [favoritas, avisar])

  const guardarAviso = useCallback(async (d) => {
    try {
      if (d.id) await api.actualizarAviso(d.id, d)
      else await api.crearAviso(d)
      setAvisos(await api.avisos())
      return true
    } catch (e) { avisar(e.message, 'error'); return false }
  }, [avisar])
  const eliminarAviso = useCallback(async (id) => {
    await api.eliminarAviso(id).catch((e) => avisar(e.message, 'error'))
    setAvisos(await api.avisos())
  }, [avisar])
  const marcarAvisoEnviado = useCallback(async (id) => {
    await api.avisoEnviado(id).catch(() => {})
    setAvisos(await api.avisos())
  }, [])

  const valor = useMemo(() => {
    const rol = sesion?.rol ?? null
    const esAdmin = rol === 'ADMIN'
    const ids = favoritas.map((f) => f.paradaId)
    return {
      listo, errorConexion, reintentar: iniciar, modo, sesion, rol, paradas, rutas, version, vivo, avisar, refrescar, login, logout, registrar,
      esAdmin,
      puedeEditar: esAdmin,
      puedeVer: (ruta) => !!rol && puedeVer(rol, ruta),
      portada: modo === 'api' ? api.portada : { cuentasDemo: CUENTAS_LOCALES },
      favoritas: ids, esFavorita: (id) => ids.includes(id), alternarFavorita,
      avisos, guardarAviso, eliminarAviso, marcarAvisoEnviado,
    }
  }, [listo, errorConexion, iniciar, modo, sesion, paradas, rutas, version, vivo, avisar, refrescar, login, logout, registrar, favoritas, alternarFavorita, avisos, guardarAviso, eliminarAviso, marcarAvisoEnviado])

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)
