// Composición de la SPA: rutas, menú lateral y carga inicial.
// Vista = pages/*, estado = store.jsx, acceso a datos = api/* (REST/SOAP del backend o modo local).
import { lazy, Suspense, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Home, Navigation, Activity, Box, Route as RouteIcon, FlaskConical, Plug, Database, LogOut, Menu, X, Server, HardDrive, ShieldCheck, UserRound, Lock, Search, Hand, Bus, FileBarChart, Sun, Moon, Monitor, WifiOff, RefreshCw, Download } from 'lucide-react'
import { useStore } from './store'
import { Logo } from './components/Logo'
import { Button } from './components/ui/button'
import Inicio from './pages/Inicio'
import Login from './pages/Login'
import { BuscadorParadas } from './components/BuscadorParadas'
import { Bienvenida } from './components/Bienvenida'
import { bienvenidaVista, marcarBienvenida } from './lib/preferencias'

// Cada pantalla se descarga sólo cuando se abre: la primera carga es más liviana.
const Planificador = lazy(() => import('./pages/Planificador'))
const Flujo = lazy(() => import('./pages/Flujo'))
const Rutas = lazy(() => import('./pages/Rutas'))
const Simulacion = lazy(() => import('./pages/Simulacion'))
const Integracion = lazy(() => import('./pages/Integracion'))
const Administracion = lazy(() => import('./pages/Administracion'))
const Conteo = lazy(() => import('./pages/Conteo'))
const Abordaje = lazy(() => import('./pages/Abordaje'))
const Reportes = lazy(() => import('./pages/Reportes'))
import { VigilanteAvisos } from './components/Avisos'
import { useTema } from './lib/tema'
import { ROLES } from './lib/roles'

const Vista3D = lazy(() => import('./pages/Vista3D'))

const MENU = [
  { to: '/inicio', etiqueta: 'Inicio', icon: Home },
  { to: '/planificar', etiqueta: '¿A qué parada voy?', corto: 'Planificar', icon: Navigation },
  { to: '/flujo', etiqueta: 'Flujo de personas', corto: 'Flujo', icon: Activity },
  { to: '/corredor-3d', etiqueta: 'Corredor en 3D', corto: '3D', icon: Box },
  { to: '/rutas', etiqueta: 'Rutas y tiempos', corto: 'Rutas', icon: RouteIcon },
  { to: '/conteo', etiqueta: 'Conteo en campo', icon: Hand, grupo: 'Administración' },
  { to: '/abordaje', etiqueta: 'Abordaje de unidades', icon: Bus, grupo: 'Administración' },
  { to: '/reportes', etiqueta: 'Reportes', icon: FileBarChart, grupo: 'Administración' },
  { to: '/simulacion', etiqueta: 'Simulación', icon: FlaskConical, grupo: 'Administración' },
  { to: '/integraciones', etiqueta: 'Integraciones', icon: Plug, grupo: 'Administración' },
  { to: '/administracion', etiqueta: 'Tablas y usuarios', icon: Database, grupo: 'Administración' },
]

/** Abre la pantalla sólo si el rol de la sesión la permite; si no, explica por qué. */
function Protegida({ ruta, children }) {
  const { puedeVer } = useStore()
  if (puedeVer(ruta)) return children
  return (
    <div className="grid min-h-full place-items-center px-6 py-16">
      <div className="max-w-md text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-cielo text-quito-azul"><Lock className="size-6" /></span>
        <h1 className="mt-5 text-3xl font-extrabold text-quito-azul">Esta sección es del administrador</h1>
        <p className="mt-2 text-pizarra">Con tu cuenta de usuario puedes planificar tu viaje, ver el flujo del corredor, recorrer Quito en 3D y consultar los tiempos a El Labrador.</p>
        <NavLink to="/planificar" className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-quito-rojo px-6 font-bold text-white hover:bg-quito-rojo-600"><Navigation className="size-4" />Ir al planificador</NavLink>
      </div>
    </div>
  )
}

function Enlace({ to, etiqueta, icon: Icon, onNav }) {
  return (
    <NavLink to={to} onClick={onNav} className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors ${isActive ? 'text-quito-azul' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}>
      {({ isActive }) => (<>
        {isActive && <motion.span layoutId="menu-activo" className="absolute inset-0 rounded-xl bg-white" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
        <Icon className={`relative size-[18px] ${isActive ? 'text-quito-rojo' : ''}`} />
        <span className="relative font-semibold">{etiqueta}</span>
      </>)}
    </NavLink>
  )
}

function Menu_({ onNav, onBuscar }) {
  const { modo, sesion, rol, esAdmin, logout, puedeVer, vivo } = useStore()
  return (
    <nav className="relative flex h-full flex-col bg-quito-azul text-white">
      {/* franja de la bandera de Quito */}
      <div aria-hidden className="absolute inset-y-0 right-0 flex w-2"><span className="flex-1 bg-quito-azul-700" /><span className="flex-[2] bg-quito-rojo" /><span className="flex-1 bg-quito-azul-700" /></div>
      <div className="px-5 pb-4 pt-6"><Logo /></div>
      <button onClick={onBuscar} className="mx-3 mb-4 mr-5 flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2.5 text-left text-sm text-white/75 hover:bg-white/15 hover:text-white">
        <Search className="size-4" /><span className="flex-1">Buscar parada</span><kbd className="rounded border border-white/20 px-1.5 text-[11px] text-white/60">Ctrl K</kbd>
      </button>
      <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
        {MENU.filter((m) => !m.grupo && puedeVer(m.to)).map((m) => <Enlace key={m.to} {...m} onNav={onNav} />)}
        {esAdmin && <p className="mt-5 px-3 pb-1 text-xs font-semibold text-quito-oro">Administración</p>}
        {MENU.filter((m) => m.grupo && puedeVer(m.to)).map((m) => <Enlace key={m.to} {...m} onNav={onNav} />)}
      </div>
      <div className="m-3 mr-5 rounded-xl bg-white/10 p-3 text-sm">
        <div className="flex items-center gap-3">
          <span className={`grid size-10 shrink-0 place-items-center rounded-full font-bold ${esAdmin ? 'bg-quito-oro text-quito-azul' : 'bg-white text-quito-azul'}`}>{sesion?.iniciales ?? '·'}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-white">{sesion?.nombre ?? sesion?.username}</span>
            <span className="flex items-center gap-1 text-xs text-white/70">{esAdmin ? <ShieldCheck className="size-3.5 text-quito-oro" /> : <UserRound className="size-3.5" />}{ROLES[rol]?.nombre ?? rol}</span>
          </span>
          <button onClick={logout} className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut className="size-4" /></button>
        </div>
        <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2.5 text-xs text-white/60">
          {modo === 'api' ? <Server className="size-3.5 text-quito-oro" /> : <HardDrive className="size-3.5 text-quito-oro" />}
          <span className="flex-1">{modo === 'api' ? 'Spring Boot + PostgreSQL' : 'Modo local (sin backend)'}</span>
          <span className="inline-flex items-center gap-1" title={vivo === 'vivo' ? 'Recibiendo datos en vivo' : 'Reconectando…'}>
            <span className={`size-2 rounded-full ${vivo === 'vivo' ? 'bg-[#3BD17F]' : 'bg-quito-oro'}`} />{vivo === 'vivo' ? 'En vivo' : '…'}
          </span>
        </div>
        <SelectorTema />
        <BotonInstalar />
      </div>
    </nav>
  )
}

export default function App() {
  const { listo, sesion, puedeVer, errorConexion, reintentar } = useStore()
  const [abierto, setAbierto] = useState(false)
  const [buscar, setBuscar] = useState(false)
  const [bienvenida, setBienvenida] = useState(false)
  const loc = useLocation()

  // Ctrl+K / ⌘K abre el buscador desde cualquier pantalla
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBuscar(true) } }
    const abrir = () => setBuscar(true)
    window.addEventListener('keydown', f)
    window.addEventListener('troletrace:buscar', abrir)
    return () => { window.removeEventListener('keydown', f); window.removeEventListener('troletrace:buscar', abrir) }
  }, [])
  useEffect(() => { if (sesion && !bienvenidaVista(sesion.username)) setBienvenida(true) }, [sesion])
  const cerrarBienvenida = () => { marcarBienvenida(sesion.username); setBienvenida(false) }
  if (!listo) {
    return (
      <div className="grid h-full place-items-center bg-quito-azul text-white">
        <div className="flex flex-col items-center gap-4"><Logo /><p className="text-white/70">Cargando el corredor y 10 000 registros de afluencia…</p></div>
      </div>
    )
  }
  if (errorConexion) return <SinConexion mensaje={errorConexion} onReintentar={reintentar} />
  if (!sesion) return <Login />
  return (
    <div className="flex h-full">
      <a href="#principal" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Saltar al contenido</a>
      <aside className="hidden w-72 shrink-0 lg:block"><Menu_ onBuscar={() => setBuscar(true)} /></aside>
      <AnimatePresence>
        {abierto && (
          <motion.aside initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} className="fixed inset-y-0 left-0 z-40 w-72 lg:hidden">
            <Menu_ onNav={() => setAbierto(false)} onBuscar={() => { setAbierto(false); setBuscar(true) }} />
          </motion.aside>
        )}
      </AnimatePresence>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between bg-quito-azul px-4 py-3 lg:hidden">
          <Logo />
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" onClick={() => setBuscar(true)} aria-label="Buscar parada"><Search /></Button>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" onClick={() => setAbierto((v) => !v)} aria-label="Menú">{abierto ? <X /> : <Menu />}</Button>
          </div>
        </header>
        <main id="principal" className="scroll-fino flex-1 overflow-y-auto pb-16 lg:pb-0">
          <Suspense fallback={<Cargando />}>
            <AnimatePresence mode="wait">
            <motion.div key={loc.pathname} className="h-full" initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }} transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}>
            <Routes location={loc}>
              <Route path="/" element={<Navigate to="/inicio" replace />} />
              <Route path="/inicio" element={<Inicio />} />
              <Route path="/planificar" element={<Planificador />} />
              <Route path="/flujo" element={<Flujo />} />
              <Route path="/corredor-3d" element={<Vista3D />} />
              <Route path="/rutas" element={<Rutas />} />
              <Route path="/conteo" element={<Protegida ruta="/conteo"><Conteo /></Protegida>} />
              <Route path="/abordaje" element={<Protegida ruta="/abordaje"><Abordaje /></Protegida>} />
              <Route path="/reportes" element={<Protegida ruta="/reportes"><Reportes /></Protegida>} />
              <Route path="/simulacion" element={<Protegida ruta="/simulacion"><Simulacion /></Protegida>} />
              <Route path="/integraciones" element={<Protegida ruta="/integraciones"><Integracion /></Protegida>} />
              <Route path="/administracion" element={<Protegida ruta="/administracion"><Administracion /></Protegida>} />
              <Route path="/login" element={<Navigate to="/inicio" replace />} />
              <Route path="*" element={<Navigate to="/inicio" replace />} />
            </Routes>
            </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
        {/* navegación inferior en el celular: las 5 pantallas de uso diario, al alcance del pulgar */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-linea bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navegación principal">
          {MENU.filter((m) => !m.grupo && puedeVer(m.to)).map(({ to, icon: Icon, corto, etiqueta }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'text-quito-rojo' : 'text-pizarra'}`}>
              <Icon className="size-5" />{corto ?? etiqueta}
            </NavLink>
          ))}
        </nav>
        <BuscadorParadas abierto={buscar} onCerrar={() => setBuscar(false)} />
        <VigilanteAvisos />
        <Bienvenida abierto={bienvenida} rol={sesion.rol} nombre={sesion.nombre} onCerrar={cerrarBienvenida} />
      </div>
    </div>
  )
}

function Cargando() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse px-5 py-8 lg:px-10" aria-label="Cargando">
      <div className="h-10 w-2/3 max-w-md rounded-xl bg-cielo" />
      <div className="mt-3 h-4 w-full max-w-xl rounded bg-cielo/70" />
      <div className="mt-8 grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-32 rounded-2xl bg-cielo/60" />)}</div>
    </div>
  )
}

function SelectorTema() {
  const { tema, setTema } = useTema()
  const opciones = [['claro', Sun, 'Claro'], ['oscuro', Moon, 'Oscuro'], ['sistema', Monitor, 'Sistema']]
  return (
    <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-lg bg-black/15 p-1" role="radiogroup" aria-label="Tema">
      {opciones.map(([k, Icon, t]) => (
        <button key={k} role="radio" aria-checked={tema === k} onClick={() => setTema(k)} title={`Tema ${t.toLowerCase()}`}
          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold ${tema === k ? 'bg-white/90 text-quito-azul' : 'text-white/70 hover:text-white'}`}>
          <Icon className="size-3.5" />{t}
        </button>
      ))}
    </div>
  )
}

function SinConexion({ mensaje, onReintentar }) {
  return (
    <div className="grid min-h-full place-items-center bg-papel px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-cielo text-quito-azul"><WifiOff className="size-6" /></span>
        <h1 className="mt-5 text-3xl font-extrabold text-quito-azul">Sin conexión con TroleTrace</h1>
        <p className="mt-2 text-pizarra">{mensaje}</p>
        <button onClick={onReintentar} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-quito-azul px-6 font-bold text-white hover:bg-quito-azul-700"><RefreshCw className="size-4" />Reintentar</button>
      </div>
    </div>
  )
}

/** "Instalar app": aparece cuando el navegador permite instalar TroleTrace como aplicación (PWA). */
function BotonInstalar() {
  const [evento, setEvento] = useState(null)
  useEffect(() => {
    const f = (e) => { e.preventDefault(); setEvento(e) }
    window.addEventListener('beforeinstallprompt', f)
    window.addEventListener('appinstalled', () => setEvento(null))
    return () => window.removeEventListener('beforeinstallprompt', f)
  }, [])
  if (!evento) return null
  return (
    <button onClick={async () => { evento.prompt(); await evento.userChoice; setEvento(null) }}
      className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg bg-quito-oro py-2 text-sm font-bold text-quito-azul hover:brightness-105">
      <Download className="size-4" />Instalar la app
    </button>
  )
}
