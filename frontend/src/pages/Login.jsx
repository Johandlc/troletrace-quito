// Inicio de sesión: con backend, sesión HTTP + CSRF (Spring Security); en modo local, cuentas de prueba.
// El rol decide qué pantallas aparecen (lib/roles.js) y qué datos entrega el backend (SeguridadConfig).
// A la izquierda, el corredor real del Trolebús con la afluencia estimada de cada parada a esta hora.
import { useState } from 'react'
import { motion } from 'motion/react'
import { TextInput, PasswordInput } from '@mantine/core'
import { AlertCircle, ArrowRight, Check, HardDrive, KeyRound, Loader2, Server, ShieldCheck, UserRound } from 'lucide-react'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/Logo'
import CorredorPortada, { NIVELES, useMinutoQuito } from '@/components/CorredorPortada'
import { ROLES } from '@/lib/roles'
import { hhmm, INICIO_SERVICIO, FIN_SERVICIO } from '@/lib/modelo'

const QUE_VE = {
  USUARIO: 'Recomendación de parada, flujo del corredor, rutas y avisos',
  ADMIN: 'Lo del pasajero más alertas, cargas, prueba de estrés y usuarios',
}
const PUNTO = { BAJA: 'bg-nivel-baja', MEDIA: 'bg-nivel-media', ALTA: 'bg-nivel-alta', CRITICA: 'bg-nivel-critica' }

export default function Login() {
  const { login, registrar, modo, portada } = useStore()
  const [vista, setVista] = useState('entrar') // 'entrar' | 'crear'
  const minuto = useMinutoQuito()
  const enServicio = minuto >= INICIO_SERVICIO && minuto <= FIN_SERVICIO

  return (
    <div className="grid min-h-full bg-papel lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* El corredor */}
      <section className="relative overflow-hidden bg-quito-azul text-white">
        <div aria-hidden className="absolute inset-y-0 right-0 hidden w-2 lg:flex lg:flex-col"><span className="flex-1 bg-quito-azul-700" /><span className="flex-[2] bg-quito-rojo" /><span className="flex-1 bg-quito-azul-700" /></div>
        <div className="relative flex h-full flex-col px-6 py-6 sm:px-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-6 lg:py-10 lg:pr-12">
          <div className="flex flex-col">
            <Logo />
            <h1 className="mt-6 max-w-[14ch] text-3xl font-extrabold leading-[1.02] sm:text-4xl lg:mt-auto lg:text-[3.4rem]">¿A qué parada te conviene ir?</h1>
            <p className="mt-3 max-w-[40ch] text-[15px] leading-relaxed text-white/75 lg:text-base">Las 35 paradas del Trolebús, de El Labrador a Quitumbe, con cuánta gente espera en cada una y cuál te deja subir antes.</p>
            <div className="mt-8 hidden lg:block">
              <p className="text-sm font-semibold text-white">{enServicio ? `Afluencia estimada a las ${hhmm(minuto)}` : `Fuera de servicio a las ${hhmm(minuto)}`}</p>
              {enServicio ? (
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/75">
                  {NIVELES.map(([k, t]) => <li key={k} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${PUNTO[k]}`} />{t}</li>)}
                </ul>
              ) : <p className="mt-1 text-sm text-white/70">El servicio empieza a las 05:30. Puedes planificar tu viaje de mañana.</p>}
            </div>
            <p className="mt-auto hidden pt-10 text-xs text-white/50 lg:block">Trazado del corredor: © OpenStreetMap (ODbL).</p>
          </div>
          <div className="hidden min-h-0 lg:block"><CorredorPortada minuto={minuto} /></div>
        </div>
      </section>

      {/* Formulario */}
      <section className="grid place-items-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-[400px]">
          {vista === 'crear'
            ? <CrearCuenta registrar={registrar} setVista={setVista} modo={modo} />
            : <Entrar login={login} setVista={setVista} demo={[...(portada?.cuentasDemo ?? [])].sort((a, b) => (a.rol === 'ADMIN') - (b.rol === 'ADMIN'))} />}
          <p className="mt-8 flex items-center gap-2 border-t border-linea pt-4 text-xs text-pizarra">
            {modo === 'api' ? <Server className="size-3.5" /> : <HardDrive className="size-3.5" />}
            {modo === 'api' ? 'Conectado a Spring Boot y PostgreSQL.' : 'Modo local: sin backend, los roles sólo ocultan pantallas.'}
          </p>
        </div>
      </section>
    </div>
  )
}

function Entrar({ login, setVista, demo }) {
  const [u, setU] = useState('')
  const [c, setC] = useState('')
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(null) // null | 'form' | username de la cuenta de prueba
  const [mayus, setMayus] = useState(false)

  const entrar = async (usuario, clave, quien) => {
    setEnviando(quien); setError(null)
    try { await login(usuario, clave) } catch (err) { setError(err.message); setEnviando(null) }
  }
  const enviar = (e) => {
    e.preventDefault()
    if (!u.trim() || !c) { setError('Escribe tu usuario y tu contraseña.'); return }
    entrar(u.trim(), c, 'form')
  }
  const revisarMayus = (e) => setMayus(e.getModifierState?.('CapsLock') ?? false)

  return (
    <form onSubmit={enviar} className="w-full" noValidate>
      <Pestanas vista="entrar" setVista={setVista} />
      <h2 className="mt-7 text-[2rem] font-extrabold leading-tight text-quito-azul">Inicia sesión</h2>
      <p className="mt-1 text-pizarra">Entra para ver tus paradas guardadas, tus avisos y la recomendación de hoy.</p>
      <div className="mt-6 flex flex-col gap-4">
        <TextInput size="md" label="Usuario" value={u} onChange={(e) => setU(e.currentTarget.value)} autoComplete="username" required
          leftSection={<UserRound className="size-4" />} autoFocus />
        <PasswordInput size="md" label="Contraseña" value={c} onChange={(e) => setC(e.currentTarget.value)} autoComplete="current-password" required
          leftSection={<KeyRound className="size-4" />} onKeyUp={revisarMayus} onKeyDown={revisarMayus}
          description={mayus ? 'Tienes activadas las mayúsculas' : undefined} />
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-quito-rojo-600">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />{error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={!!enviando} className="mt-1">
          {enviando === 'form' ? <><Loader2 className="animate-spin" />Entrando…</> : <>Entrar<ArrowRight /></>}
        </Button>
      </div>

      {!!demo.length && (
        <div className="mt-8">
          <p className="text-sm font-semibold text-tinta">O entra con una cuenta de prueba</p>
          <ul className="mt-3 flex flex-col gap-2">
            {demo.map((d) => {
              const Icon = d.rol === 'ADMIN' ? ShieldCheck : UserRound
              return (
                <li key={d.username}>
                  <motion.button type="button" whileTap={{ scale: 0.985 }} disabled={!!enviando} onClick={() => entrar(d.username, d.password ?? '', d.username)}
                    className="group flex w-full items-center gap-3 rounded-2xl border border-linea bg-white p-3 text-left transition-colors hover:border-quito-azul-500 disabled:opacity-60">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${d.rol === 'ADMIN' ? 'bg-quito-oro text-quito-azul' : 'bg-quito-azul text-white'}`}><Icon className="size-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2"><span className="font-bold text-tinta">{ROLES[d.rol]?.nombre ?? d.rol}</span><span className="truncate font-mono text-xs text-pizarra">{d.username}</span></span>
                      <span className="block text-xs leading-snug text-pizarra">{QUE_VE[d.rol] ?? ''}</span>
                    </span>
                    {enviando === d.username ? <Loader2 className="size-4 animate-spin text-quito-azul" /> : <ArrowRight className="size-4 text-pizarra transition-transform group-hover:translate-x-0.5 group-hover:text-quito-azul" />}
                  </motion.button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </form>
  )
}

function Pestanas({ vista, setVista }) {
  return (
    <div className="flex rounded-full bg-cielo/60 p-1" role="tablist" aria-label="Acceso">
      {[['entrar', 'Iniciar sesión'], ['crear', 'Crear cuenta']].map(([k, t]) => (
        <button key={k} type="button" role="tab" aria-selected={vista === k} onClick={() => setVista(k)}
          className={`relative flex-1 rounded-full px-4 py-2 text-sm font-bold ${vista === k ? 'text-white' : 'text-pizarra hover:text-tinta'}`}>
          {vista === k && <motion.span layoutId="pestana-login" className="absolute inset-0 rounded-full bg-quito-azul" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <span className="relative">{t}</span>
        </button>
      ))}
    </div>
  )
}

/** Registro de pasajeros: queda con el rol USUARIO y entra de una vez. */
function CrearCuenta({ registrar, setVista, modo }) {
  const [d, setD] = useState({ nombre: '', username: '', correo: '', password: '' })
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const cambia = (k) => (e) => { const v = e.currentTarget.value; setD((x) => ({ ...x, [k]: v })) }
  const reglas = [
    ['8 caracteres o más', d.password.length >= 8],
    ['al menos una letra', /[A-Za-z]/.test(d.password)],
    ['al menos un número', /\d/.test(d.password)],
  ]
  const usuarioValido = /^[A-Za-z0-9._-]{3,40}$/.test(d.username)
  const valido = d.nombre.trim() && usuarioValido && reglas.every(([, ok]) => ok)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true); setError(null)
    try { await registrar({ ...d, correo: d.correo.trim() || undefined, nombre: d.nombre.trim() }) } catch (err) { setError(err.message) } finally { setEnviando(false) }
  }
  return (
    <form onSubmit={enviar} className="w-full">
      <Pestanas vista="crear" setVista={setVista} />
      <h2 className="mt-7 text-[2rem] font-extrabold leading-tight text-quito-azul">Crea tu cuenta</h2>
      <p className="mt-1 text-pizarra">Es gratis. Guardas tus paradas, recibes avisos cuando estén holgadas y planificas tu viaje.</p>
      <div className="mt-6 flex flex-col gap-4">
        <TextInput size="md" label="Tu nombre" value={d.nombre} onChange={cambia('nombre')} autoComplete="name" required />
        <TextInput size="md" label="Usuario" description="Letras, números, punto o guion" value={d.username} onChange={cambia('username')} autoComplete="username" required
          error={d.username && !usuarioValido ? 'Usa de 3 a 40 letras, números, punto o guion' : null} />
        <TextInput size="md" label="Correo (opcional)" type="email" value={d.correo} onChange={cambia('correo')} autoComplete="email" />
        <PasswordInput size="md" label="Contraseña" value={d.password} onChange={cambia('password')} autoComplete="new-password" required />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Requisitos de la contraseña">
          {reglas.map(([t, ok]) => <li key={t} className={`flex items-center gap-1 ${ok ? 'text-[#1F7A4D]' : 'text-pizarra'}`}><Check className={`size-3.5 ${ok ? '' : 'opacity-30'}`} />{t}</li>)}
        </ul>
        {error && <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-quito-rojo-600"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</p>}
        <Button type="submit" size="lg" disabled={enviando || !valido} className="mt-1">{enviando ? <><Loader2 className="animate-spin" />Creando…</> : <>Crear cuenta y entrar<ArrowRight /></>}</Button>
      </div>
      <p className="mt-4 text-xs text-pizarra">{modo === 'api' ? 'Tu contraseña se guarda cifrada (BCrypt).' : 'Modo local: la cuenta se guarda sólo en este navegador.'}</p>
    </form>
  )
}
