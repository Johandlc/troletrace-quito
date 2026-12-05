// Inicio: presentación de TroleTrace con Quito en 3D de fondo, el estado del corredor en vivo y accesos directos.
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { animate, motion, useInView, useScroll, useTransform } from 'motion/react'
import { Navigation, Box, Activity, MapPin, Users, Timer, Radio, CloudSun, FileCode2, FlaskConical , Search, Star, Bell } from 'lucide-react'
import { useStore } from '@/store'
import { NivelBadge } from '@/components/ui/badge'
import { useFavoritas } from '@/lib/preferencias'
import { AvisoModal, MisAvisos } from '@/components/Avisos'
import { api } from '@/api'
import { minutoQuito, INICIO_SERVICIO, FIN_SERVICIO, hhmm } from '@/lib/modelo'
import { colorPct } from '@/lib/colores'

const QuitoEscena = lazy(() => import('@/components/escena/QuitoEscena').then((m) => ({ default: m.QuitoEscena })))

/** Número que cuenta hasta su valor cuando entra en pantalla. */
function Contador({ valor, decimales = 0, sufijo = '' }) {
  const ref = useRef(null)
  const visto = useInView(ref, { once: true, margin: '-40px' })
  const [v, setV] = useState(0)
  useEffect(() => {
    if (!visto) return
    const c = animate(0, valor, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: setV })
    return () => c.stop()
  }, [visto, valor])
  return <span ref={ref} className="tabular">{v.toLocaleString('es-EC', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}{sufijo}</span>
}

const PASOS = [
  { icon: MapPin, titulo: 'Dinos dónde estás', texto: 'Elige la parada más cercana o comparte tu ubicación. También puedes escoger la hora a la que sales.' },
  { icon: Users, titulo: 'Comparamos las paradas cercanas', texto: 'Cuánta gente espera en cada una, qué tan lleno viene el trole y cuánto tardas a pie y a bordo.' },
  { icon: Navigation, titulo: 'Sube donde vas más cómodo', texto: 'Te decimos a qué parada ir y cuántos minutos te toma llegar a El Labrador o a tu destino.' },
]

export default function Inicio() {
  const { paradas, version, esAdmin, sesion } = useStore()
  const { ids: favoritas, alternar } = useFavoritas()
  const { avisos } = useStore()
  const [avisoDe, setAvisoDe] = useState(null)
  // En celulares o con "reducir movimiento" se usa una imagen del mapa en vez de la escena 3D (más rápido y menos batería).
  const [ligero] = useState(() => window.matchMedia('(max-width: 767px), (prefers-reduced-motion: reduce)').matches)
  const [estado, setEstado] = useState(null)
  const ahora = minutoQuito()
  const enServicio = ahora >= INICIO_SERVICIO && ahora <= FIN_SERVICIO
  const minuto = enServicio ? ahora : 7 * 60 + 15
  const hero = useRef(null)
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] })
  const subir = useTransform(scrollYProgress, [0, 1], [0, -120])
  const opacidad = useTransform(scrollYProgress, [0, 0.8], [1, 0])

  useEffect(() => { api.estado(minuto).then(setEstado).catch(() => {}) }, [minuto, version])
  const masLlena = estado ? [...estado.paradas].sort((a, b) => b.ocupacionPct - a.ocupacionPct)[0] : null

  return (
    <div className="bg-papel">
      {/* ---------------- héroe con Quito en 3D */}
      <section ref={hero} className="relative isolate h-[min(860px,100svh)] overflow-hidden bg-quito-azul text-white">
        <div className="absolute inset-0 -z-10 opacity-95">
          <Suspense fallback={null}>
            {estado && !ligero && <QuitoEscena estado={estado} minuto={minuto} interactiva={false} intro efectos />}
            {ligero && <div className="absolute inset-0 bg-cover bg-center opacity-60" style={{ backgroundImage: 'url(/quito/mapa.jpg)' }} />}
          </Suspense>
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,#00205B_0%,rgba(0,32,91,0.88)_32%,rgba(0,32,91,0.15)_70%,rgba(0,32,91,0)_100%)]" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-quito-azul to-transparent" />

        <motion.div style={{ y: subir, opacity: opacidad }} className="mx-auto flex h-full max-w-7xl flex-col justify-center px-6 lg:px-10">
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
            className="mb-5 inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm backdrop-blur">
            <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-quito-oro opacity-75" /><span className="relative inline-flex size-2.5 rounded-full bg-quito-oro" /></span>
            {estado ? `${enServicio ? 'Ahora' : 'A las 07:15'}: ${estado.personasEsperando.toLocaleString('es-EC')} personas esperando en ${estado.paradas.length} paradas` : 'Cargando el corredor…'}
          </motion.p>
          <h1 className="max-w-[13ch] text-5xl font-extrabold leading-[0.98] md:text-7xl">
            {['Viaja en trole', 'sin apretones.'].map((linea, i) => (
              <motion.span key={linea} className="block" initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ delay: 0.25 + i * 0.15, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>{linea}</motion.span>
            ))}
          </h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-6 max-w-[46ch] text-lg text-white/80">
            TroleTrace mide cuánta gente espera en cada parada del corredor del Trolebús, de Quitumbe a El Labrador, y te dice a cuál te conviene ir para viajar más cómodo.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }} className="mt-8 flex flex-wrap gap-3">
            <Link to="/planificar" className="inline-flex h-12 items-center gap-2 rounded-full bg-quito-rojo px-7 font-bold text-white transition-transform hover:-translate-y-0.5 hover:bg-quito-rojo-600"><Navigation className="size-5" />¿A qué parada voy?</Link>
            <Link to="/corredor-3d" className="inline-flex h-12 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-7 font-bold text-white backdrop-blur transition-colors hover:bg-white/20"><Box className="size-5" />Recorrer Quito en 3D</Link>
          </motion.div>
          {masLlena && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/75">
              <span>Parada más llena: <strong className="text-white">{masLlena.nombre}</strong> ({masLlena.ocupacionPct} %)</span>
              <span>Desde Quitumbe a El Labrador: <strong className="text-white">{Math.round(estado.paradas.at(-1).minutosAlDestino)} min</strong> a las {hhmm(minuto)}</span>
            </motion.div>
          )}
        </motion.div>
      </section>

      {/* ---------------- tus paradas favoritas, con su estado de ahora */}
      <section className="mx-auto max-w-7xl px-6 pt-14 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-3xl font-extrabold text-quito-azul">Tus paradas</h2>
          <button onClick={() => window.dispatchEvent(new Event('troletrace:buscar'))} className="inline-flex items-center gap-2 font-bold text-quito-azul-500 hover:underline"><Search className="size-4" />Buscar y agregar</button>
        </div>
        {favoritas.length ? (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {favoritas.map((id) => {
              const e = estado?.paradas.find((p) => p.paradaId === id)
              const p = paradas.find((x) => x.id === id)
              if (!p) return null
              return (
                <motion.li key={id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="rounded-[var(--radius)] border border-linea bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="truncate text-lg font-bold text-tinta">{p.nombre}</p><p className="text-xs text-pizarra">{p.codigo}</p></div>
                    <div className="flex">
                      <button onClick={() => setAvisoDe(p)} aria-label={`Avisarme cuando ${p.nombre} esté holgada`} title="Avisarme cuando esté holgada" className="rounded-full p-1 hover:bg-cielo">
                        <Bell className={`size-4 ${avisos.some((a) => a.paradaId === id && a.activo) ? 'fill-quito-rojo text-quito-rojo' : 'text-pizarra'}`} />
                      </button>
                      <button onClick={() => alternar(id)} aria-label={`Quitar ${p.nombre} de favoritas`} className="rounded-full p-1 hover:bg-cielo"><Star className="size-4 fill-quito-oro text-quito-oro" /></button>
                    </div>
                  </div>
                  {e && <NivelBadge className="mt-2" nivel={e.nivel} pct={e.ocupacionPct} />}
                  {e && <p className="mt-2 text-sm text-pizarra"><strong className="text-tinta tabular">{e.personas}</strong> esperando · {e.minutosEspera} min de espera · {Math.round(e.minutosAlDestino)} min a El Labrador</p>}
                  <Link to={`/planificar?origen=${id}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-quito-rojo hover:underline"><Navigation className="size-4" />Planificar desde aquí</Link>
                </motion.li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-3 max-w-[60ch] rounded-[var(--radius)] border border-dashed border-linea bg-white px-5 py-4 text-pizarra">Aún no tienes paradas guardadas. Marca con <Star className="inline size-4 align-[-2px] text-quito-oro" /> las que usas (en el buscador o en el planificador) y aquí verás cómo están cada vez que entres.</p>
        )}

        <MisAvisos />
        <AvisoModal abierto={!!avisoDe} onCerrar={() => setAvisoDe(null)} parada={avisoDe} aviso={avisos.find((a) => a.paradaId === avisoDe?.id)} />
      </section>

      {/* ---------------- el corredor de un vistazo */}
      <section className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-4xl font-extrabold text-quito-azul">El corredor, parada por parada</h2>
            <p className="mt-2 max-w-[60ch] text-pizarra">De norte a sur, la altura de cada barra es la gente que espera {enServicio ? 'ahora mismo' : 'a las 07:15, en hora pico'}. Toca una para planificar desde ahí.</p>
          </div>
          <Link to="/flujo" className="inline-flex items-center gap-2 font-bold text-quito-azul-500 hover:underline"><Activity className="size-4" />Ver el flujo del día</Link>
        </div>
        <div className="scroll-fino mt-8 overflow-x-auto pb-3">
          <div className="flex min-w-[980px] items-end gap-1.5 border-b-4 border-quito-azul pb-0" style={{ height: 240 }}>
            {(estado?.paradas ?? paradas.map((p) => ({ paradaId: p.id, nombre: p.nombre, ocupacionPct: 0, personas: 0 }))).map((p, i) => (
              <Link key={p.paradaId} to={`/planificar?origen=${p.paradaId}`} className="group relative flex h-full flex-1 flex-col justify-end" title={`${p.nombre}: ${p.personas} personas`}>
                <motion.div className="w-full rounded-t-md" style={{ background: colorPct(p.ocupacionPct) }}
                  initial={{ height: 0 }} whileInView={{ height: `${Math.min(p.ocupacionPct, 140) / 140 * 100}%` }} viewport={{ once: true }}
                  transition={{ delay: i * 0.025, type: 'spring', stiffness: 90, damping: 16 }} />
                <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-tinta px-2 py-1 text-xs text-white group-hover:block">{p.nombre}, {p.ocupacionPct} %</span>
              </Link>
            ))}
          </div>
          <div className="mt-2 flex min-w-[980px] justify-between text-xs font-semibold text-pizarra"><span>El Labrador</span><span>La Colón</span><span>Centro Histórico</span><span>El Recreo</span><span>Morán Valverde</span><span>Quitumbe</span></div>
        </div>
      </section>

      {/* ---------------- cómo funciona (es una secuencia real: tres pasos) */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <h2 className="max-w-[20ch] text-4xl font-extrabold text-quito-azul">Tres pasos para viajar más cómodo</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {PASOS.map((p, i) => (
              <motion.li key={p.titulo} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ delay: i * 0.12, duration: 0.6 }}
                className="relative overflow-hidden rounded-[var(--radius)] border border-linea p-6">
                <span className="display absolute -right-2 -top-6 text-[110px] font-extrabold leading-none text-cielo">{i + 1}</span>
                <p.icon className="relative size-8 text-quito-rojo" />
                <h3 className="relative mt-4 text-xl font-bold text-tinta">{p.titulo}</h3>
                <p className="relative mt-2 text-pizarra">{p.texto}</p>
              </motion.li>
            ))}
          </ol>
          <Link to="/planificar" className="mt-10 inline-flex h-12 items-center gap-2 rounded-full bg-quito-azul px-7 font-bold text-white hover:bg-quito-azul-700"><Navigation className="size-5" />Probar el planificador</Link>
        </div>
      </section>

      {/* ---------------- cifras */}
      <section className="bg-quito-azul py-20 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 md:grid-cols-4 lg:px-10">
          {[
            { v: 20, d: 0, s: ' km', t: 'de corredor real, trazado con OpenStreetMap' },
            { v: 35, d: 0, s: '', t: 'paradas y estaciones con su gente en espera' },
            { v: 10000, d: 0, s: '', t: 'registros de afluencia en la simulación del día' },
            { v: estado ? Math.round(estado.paradas.at(-1).minutosAlDestino) : 60, d: 0, s: ' min', t: 'de Quitumbe a El Labrador a esta hora' },
          ].map((c) => (
            <div key={c.t} className="border-l-4 border-quito-rojo pl-5">
              <div className="display text-5xl font-extrabold"><Contador valor={c.v} decimales={c.d} sufijo={c.s} /></div>
              <p className="mt-2 text-white/70">{c.t}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- de dónde salen los datos */}
      <section className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
        <h2 className="text-4xl font-extrabold text-quito-azul">De dónde salen los datos</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: MapPin, t: 'OpenStreetMap', d: 'Trazado de los circuitos C1, C4 y C6, paradas, calles, parques y la huella de más de 120 mil edificios de Quito.' },
            { icon: CloudSun, t: 'Open-Meteo', d: 'Clima real de Quito: con lluvia sube la espera y el trole va más lento.' },
            { icon: Radio, t: 'Sensores por REST', d: 'Conteos de personas por parada desde una API externa, validados antes de guardarse.' },
            { icon: FileCode2, t: 'Servicio SOAP', d: 'Los contadores de las paradas registran la afluencia con un contrato WSDL.' },
          ].map((c, i) => (
            <motion.div key={c.t} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
              className="rounded-[var(--radius)] border border-linea bg-white p-5">
              <c.icon className="size-6 text-quito-azul-500" />
              <h3 className="mt-3 font-bold text-tinta">{c.t}</h3>
              <p className="mt-1 text-sm text-pizarra">{c.d}</p>
            </motion.div>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          {esAdmin && <Link to="/simulacion" className="inline-flex items-center gap-2 rounded-full border border-linea bg-white px-5 py-2.5 font-semibold text-tinta hover:bg-cielo/50"><FlaskConical className="size-4" />Simular un día</Link>}
          <Link to="/rutas" className="inline-flex items-center gap-2 rounded-full border border-linea bg-white px-5 py-2.5 font-semibold text-tinta hover:bg-cielo/50"><Timer className="size-4" />Tiempos a El Labrador</Link>
        </div>
      </section>

      <footer className="border-t border-linea bg-white">
        <div className="flex h-2"><span className="flex-1 bg-quito-azul" /><span className="flex-[2] bg-quito-rojo" /><span className="flex-1 bg-quito-azul" /></div>
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-6 py-6 text-sm text-pizarra lg:px-10">
          <span>TroleTrace, proyecto académico de Johan Pillajo. No es un servicio oficial del Trolebús ni del Municipio de Quito.</span>
          <span>Mapa © OpenStreetMap contributors · Relieve: AWS Terrain Tiles · Clima: Open-Meteo</span>
        </div>
      </footer>
    </div>
  )
}
