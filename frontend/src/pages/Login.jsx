// Inicio de sesión: con backend, sesión HTTP + CSRF (Spring Security); en modo local, cuentas de prueba.
// El rol decide qué pantallas aparecen (lib/roles.js) y qué datos entrega el backend (SeguridadConfig).
import { useState } from 'react'
import { motion } from 'motion/react'
import { TextInput, PasswordInput } from '@mantine/core'
import { ShieldCheck, UserRound, Check, Server, HardDrive } from 'lucide-react'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Logo, LogoMarca } from '@/components/Logo'
import { ROLES } from '@/lib/roles'

const VE = {
  ADMIN: ['Flujo, planificador, 3D y rutas', 'Alertas de congestión y registros de afluencia', 'Simulación de 10 000 registros', 'Integraciones REST y servicio SOAP', 'Tablas (CRUD) y usuarios'],
  USUARIO: ['¿A qué parada voy? con la recomendación', 'Flujo de personas del corredor', 'Quito y el corredor en 3D', 'Rutas y tiempos a El Labrador'],
}

export default function Login() {
  const { login, registrar, modo, portada } = useStore()
  const [vista, setVista] = useState('entrar') // 'entrar' | 'crear'
  const [u, setU] = useState('')
  const [c, setC] = useState('')
  const [elegido, setElegido] = useState(null)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const demo = portada?.cuentasDemo ?? []

  const entrar = async (e) => {
    e.preventDefault()
    setEnviando(true); setError(null)
    try { await login(u, c) } catch (err) { setError(err.message) } finally { setEnviando(false) }
  }
  const elegir = (rol) => {
    setElegido(rol)
    const d = demo.find((x) => x.rol === rol)
    if (d) { setU(d.username); setC(d.password ?? '') }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Panel de marca y roles */}
      <section className="relative overflow-hidden bg-quito-azul px-6 py-10 text-white sm:px-12 lg:py-14">
        <div aria-hidden className="absolute inset-y-0 right-0 hidden w-2 lg:flex lg:flex-col"><span className="flex-1 bg-quito-azul-700" /><span className="flex-[2] bg-quito-rojo" /><span className="flex-1 bg-quito-azul-700" /></div>
        <Logo />
        <motion.h1 initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mt-12 max-w-[16ch] text-4xl font-extrabold leading-[1.05] sm:text-5xl">Cada rol ve lo que necesita.</motion.h1>
        <p className="mt-4 max-w-[52ch] text-white/75">Elige con qué cuenta entrar. El backend también aplica estas reglas: un usuario no recibe registros, alertas ni datos de administración aunque los pida a la API.</p>

        <div className="mt-8 grid gap-4 xl:grid-cols-2">
          {['USUARIO', 'ADMIN'].map((rol, i) => {
            const Icon = rol === 'ADMIN' ? ShieldCheck : UserRound
            const activo = elegido === rol
            return (
              <motion.button key={rol} type="button" onClick={() => elegir(rol)}
                initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className={`rounded-2xl border p-5 text-left transition-colors ${activo ? 'border-quito-oro bg-white text-quito-azul' : 'border-white/15 bg-white/[0.06] hover:bg-white/10'}`}>
                <div className="flex items-center gap-3">
                  <span className={`grid size-10 place-items-center rounded-xl ${rol === 'ADMIN' ? 'bg-quito-oro text-quito-azul' : activo ? 'bg-quito-azul text-white' : 'bg-white text-quito-azul'}`}><Icon className="size-5" /></span>
                  <span className="text-lg font-bold">{ROLES[rol].nombre}</span>
                </div>
                <ul className={`mt-4 flex flex-col gap-1.5 text-sm ${activo ? 'text-pizarra' : 'text-white/75'}`}>
                  {VE[rol].map((t) => <li key={t} className="flex gap-2"><Check className={`mt-0.5 size-4 shrink-0 ${activo ? 'text-quito-rojo' : 'text-quito-oro'}`} />{t}</li>)}
                </ul>
              </motion.button>
            )
          })}
        </div>
      </section>

      {/* Formulario */}
      <section className="order-first grid place-items-center bg-white px-6 py-10 sm:px-12 lg:order-none">
        <div className="w-full max-w-sm">
        {vista === 'crear' ? <CrearCuenta registrar={registrar} setVista={setVista} modo={modo} /> : (
        <form onSubmit={entrar} className="w-full">
          <div className="mb-5 lg:hidden"><LogoMarca size={48} /></div>
          <Pestanas vista={vista} setVista={setVista} />
          <h2 className="mt-6 text-3xl font-extrabold text-quito-azul">Inicia sesión</h2>
          <p className="mt-1 text-pizarra">{elegido ? `Entrando como ${ROLES[elegido].nombre.toLowerCase()}.` : 'Escribe tu usuario y contraseña, o toca un rol para usar su cuenta de prueba.'}</p>
          <div className="mt-6 flex flex-col gap-3">
            <TextInput label="Usuario" value={u} onChange={(e) => setU(e.currentTarget.value)} autoComplete="username" required />
            <PasswordInput label="Contraseña" value={c} onChange={(e) => setC(e.currentTarget.value)} autoComplete="current-password" required />
            {error && <p role="alert" className="text-sm text-quito-rojo-600">{error}</p>}
            <Button type="submit" size="lg" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</Button>
          </div>
          {!!demo.length && (
            <div className="mt-8 rounded-xl border border-linea p-4 text-sm">
              <p className="font-semibold text-tinta">Cuentas de prueba</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {demo.map((d) => (
                  <li key={d.username}>
                    <button type="button" className="text-left text-quito-azul-500 hover:underline" onClick={() => elegir(d.rol)}>
                      <strong>{d.username}</strong> / {d.password}
                    </button>
                    <span className="text-pizarra">: {ROLES[d.rol]?.nombre ?? d.rol}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-6 flex items-center gap-2 text-xs text-pizarra">
            {modo === 'api' ? <Server className="size-3.5" /> : <HardDrive className="size-3.5" />}
            {modo === 'api' ? 'Conectado a Spring Boot + PostgreSQL.' : 'Modo local: sin backend, los roles sólo ocultan pantallas.'}
          </p>
        </form>
        )}
        </div>
      </section>
    </div>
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
      <h2 className="mt-6 text-3xl font-extrabold text-quito-azul">Crea tu cuenta</h2>
      <p className="mt-1 text-pizarra">Es gratis. Guardas tus paradas, recibes avisos cuando estén holgadas y planificas tu viaje.</p>
      <div className="mt-6 flex flex-col gap-3">
        <TextInput label="Tu nombre" value={d.nombre} onChange={cambia('nombre')} autoComplete="name" required />
        <TextInput label="Usuario" description="Letras, números, punto o guion" value={d.username} onChange={cambia('username')} autoComplete="username" required
          error={d.username && !usuarioValido ? 'Usa de 3 a 40 letras, números, punto o guion' : null} />
        <TextInput label="Correo (opcional)" type="email" value={d.correo} onChange={cambia('correo')} autoComplete="email" />
        <PasswordInput label="Contraseña" value={d.password} onChange={cambia('password')} autoComplete="new-password" required />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Requisitos de la contraseña">
          {reglas.map(([t, ok]) => <li key={t} className={`flex items-center gap-1 ${ok ? 'text-[#1F7A4D]' : 'text-pizarra'}`}><Check className={`size-3.5 ${ok ? '' : 'opacity-30'}`} />{t}</li>)}
        </ul>
        {error && <p role="alert" className="text-sm text-quito-rojo-600">{error}</p>}
        <Button type="submit" size="lg" disabled={enviando || !valido}>{enviando ? 'Creando…' : 'Crear cuenta y entrar'}</Button>
      </div>
      <p className="mt-6 text-xs text-pizarra">{modo === 'api' ? 'Tu cuenta se guarda en PostgreSQL con la contraseña cifrada (BCrypt).' : 'Modo local: la cuenta se guarda sólo en este navegador.'}</p>
    </form>
  )
}
