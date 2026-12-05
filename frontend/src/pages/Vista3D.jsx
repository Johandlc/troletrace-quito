// Quito en 3D: el corredor real del Trolebús sobre el relieve de la ciudad, con la gente en cada parada.
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Play, Pause, Building2, Video, Map as MapIcon, X, Navigation, Sun, Moon, Sunrise, Sunset, ArrowUp, ArrowDown, Eye, PanelLeft, Plane } from 'lucide-react'
import { api } from '@/api'
import { useStore } from '@/store'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { NivelBadge } from '@/components/ui/badge'
import { hhmm, minutoQuito, INICIO_SERVICIO, FIN_SERVICIO } from '@/lib/modelo'
import { NIVEL } from '@/lib/colores'
import { SeguimientoTrole } from '@/components/SeguimientoTrole'

const QuitoEscena = lazy(() => import('@/components/escena/QuitoEscena').then((m) => ({ default: m.QuitoEscena })))

const iconoHora = (m) => (m < 6.5 * 60 ? Sunrise : m < 17.5 * 60 ? Sun : m < 19 * 60 ? Sunset : Moon)

export default function Vista3D() {
  const { version } = useStore()
  const ahora = minutoQuito()
  const [minuto, setMinuto] = useState(ahora >= INICIO_SERVICIO && ahora <= FIN_SERVICIO ? ahora : 7 * 60 + 15)
  const [jugando, setJugando] = useState(false)
  const [estado, setEstado] = useState(null)
  const [params] = useSearchParams()
  const [seleccion, setSeleccion] = useState(() => (params.get('parada') ? { paradaId: Number(params.get('parada')) } : null))
  const [modo, setModo] = useState('ciudad')
  const [edificios, setEdificios] = useState(true)
  // seguimiento de un trolebús
  const [seguir, setSeguir] = useState({ sentido: 'norte', codigo: null })
  const [vista, setVista] = useState('detras')
  const [ritmo, setRitmo] = useState(5)
  // los datos en vivo (≈4 por segundo) van por un canal para no volver a dibujar toda la escena
  const canal = useMemo(() => { const subs = new Set(); return { ultimo: null, emitir(d) { this.ultimo = d; subs.forEach((f) => f(d)) }, suscribir(f) { subs.add(f); return () => subs.delete(f) } } }, [])
  const siguiendo = modo === 'seguir'
  const onSeguimiento = useCallback((d) => {
    if (d.elegir) setSeguir({ sentido: d.sentido, codigo: d.elegir })
    else canal.emitir(d)
  }, [canal])
  const cambiarSentido = (sentido) => { canal.emitir(null); setSeguir({ sentido, codigo: null }) }

  useEffect(() => {
    let vivo = true
    api.estado(minuto).then((e) => vivo && setEstado(e))
    return () => { vivo = false }
  }, [minuto, version])

  useEffect(() => {
    if (!jugando) return
    const id = setInterval(() => setMinuto((m) => (m + 10 > FIN_SERVICIO ? INICIO_SERVICIO : m + 10)), 600)
    return () => clearInterval(id)
  }, [jugando])

  // la parada seleccionada se refresca con el estado de la nueva hora
  const sel = useMemo(() => (seleccion && estado ? estado.paradas.find((p) => p.paradaId === seleccion.paradaId) ?? null : null), [seleccion, estado])
  const top = estado ? [...estado.paradas].sort((a, b) => b.ocupacionPct - a.ocupacionPct).slice(0, 5) : []
  const IconoHora = iconoHora(minuto)

  return (
    <div className="relative h-full min-h-[640px] overflow-hidden bg-quito-azul">
      <Suspense fallback={<div className="grid h-full place-items-center text-white/80">Cargando el relieve de Quito…</div>}>
        {estado && <QuitoEscena estado={estado} minuto={minuto} seleccion={siguiendo ? null : sel} onSeleccion={siguiendo ? undefined : setSeleccion} modo={modo} mostrarEdificios={edificios}
          ritmo={siguiendo ? ritmo : 12} seguir={seguir} vistaSeguir={vista} onSeguimiento={onSeguimiento} />}
      </Suspense>

      {/* título y leyenda */}
      <div className="pointer-events-none absolute left-4 top-4 z-30 max-w-sm lg:left-6 lg:top-6">
        {siguiendo ? <div className="pointer-events-auto"><PanelSeguimiento canal={canal} codigo={seguir.codigo} minuto={minuto} onCambiarUnidad={(codigo) => setSeguir((s) => ({ ...s, codigo }))} /></div> : (
        <div className="pointer-events-auto rounded-2xl bg-quito-azul/85 p-4 text-white backdrop-blur-md">
          <h1 className="text-2xl font-extrabold">Quito en 3D</h1>
          <p className="mt-1 text-sm text-white/75">Relieve, calles y edificios reales. La línea roja va al sur y la azul al norte; cada columna es la gente que espera.</p>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {Object.entries(NIVEL).map(([k, n]) => <span key={k} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: n.color }} />{n.texto}</span>)}
          </div>
        </div>)}
      </div>

      {/* controles de vista */}
      <div className="absolute right-4 top-4 z-30 flex flex-col items-end gap-2 lg:right-6 lg:top-6">
        <div className="flex rounded-full bg-white/90 p-1 shadow-lg backdrop-blur">
          {[['ciudad', MapIcon, 'Vista de ciudad'], ['seguir', Video, 'Seguir un trole']].map(([k, Icon, t]) => (
            <button key={k} onClick={() => setModo(k)} className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${modo === k ? 'text-white' : 'text-pizarra'}`}>
              {modo === k && <motion.span layoutId="modo3d" className="absolute inset-0 rounded-full bg-quito-azul" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <Icon className="relative size-4" /><span className="relative">{t}</span>
            </button>
          ))}
        </div>
        <AnimatePresence>
          {siguiendo && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="flex flex-col items-end gap-2">
              <Grupo valor={seguir.sentido} onCambio={cambiarSentido} id="sentido" opciones={[['norte', ArrowUp, 'Hacia El Labrador'], ['sur', ArrowDown, 'Hacia Quitumbe']]} />
              <Grupo valor={vista} onCambio={setVista} id="vista" opciones={[['detras', Eye, 'Detrás'], ['lado', PanelLeft, 'Andén'], ['arriba', Plane, 'Desde arriba']]} />
              <Grupo valor={ritmo} onCambio={setRitmo} id="ritmo" opciones={[[1, null, 'Tiempo real'], [5, null, '×5'], [20, null, '×20']]} />
            </motion.div>
          )}
        </AnimatePresence>
        <label className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-sm font-semibold text-tinta shadow-lg backdrop-blur">
          <Building2 className="size-4 text-quito-azul" />Edificios<Switch checked={edificios} onCheckedChange={setEdificios} />
        </label>
      </div>

      {/* panel de la parada seleccionada o ranking */}
      <div className={`absolute bottom-28 right-4 z-30 w-[min(340px,calc(100%-2rem))] lg:right-6 ${siguiendo ? 'hidden' : ''}`}>
        <AnimatePresence mode="wait">
          {sel ? (
            <motion.div key={sel.paradaId} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="rounded-2xl bg-white/95 p-4 shadow-xl backdrop-blur">
              <div className="flex items-start justify-between gap-2">
                <div><p className="text-xs text-pizarra">{sel.codigo} · km {sel.km.toFixed(1)}</p><h2 className="text-xl font-extrabold text-quito-azul">{sel.nombre}</h2></div>
                <button onClick={() => setSeleccion(null)} className="rounded-full p-1 text-pizarra hover:bg-cielo" aria-label="Cerrar"><X className="size-4" /></button>
              </div>
              <NivelBadge nivel={sel.nivel} pct={sel.ocupacionPct} className="mt-2" />
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-papel p-2"><dt className="text-[11px] text-pizarra">Esperando</dt><dd className="display text-xl font-bold text-quito-azul tabular">{sel.personas}</dd></div>
                <div className="rounded-xl bg-papel p-2"><dt className="text-[11px] text-pizarra">Espera</dt><dd className="display text-xl font-bold text-quito-azul tabular">{sel.minutosEspera}′</dd></div>
                <div className="rounded-xl bg-papel p-2"><dt className="text-[11px] text-pizarra">A El Labrador</dt><dd className="display text-xl font-bold text-quito-azul tabular">{Math.round(sel.minutosAlDestino)}′</dd></div>
              </dl>
              {sel.conexiones && <p className="mt-2 text-sm text-pizarra">{sel.conexiones}</p>}
              <Link to={`/planificar?origen=${sel.paradaId}`} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-quito-rojo py-2.5 text-sm font-bold text-white hover:bg-quito-rojo-600"><Navigation className="size-4" />Planificar desde aquí</Link>
            </motion.div>
          ) : (
            <motion.div key="top" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="rounded-2xl bg-white/90 p-4 shadow-xl backdrop-blur">
              <h2 className="font-bold text-tinta">Más llenas a las {hhmm(minuto)}</h2>
              <ul className="mt-2 flex flex-col gap-1">
                {top.map((p) => (
                  <li key={p.paradaId}>
                    <button onClick={() => setSeleccion(p)} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-cielo/60">
                      <span className="truncate text-sm font-semibold text-tinta">{p.nombre}</span><NivelBadge nivel={p.nivel} pct={p.ocupacionPct} />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-pizarra">Toca una columna para volar hasta esa parada.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* barra de tiempo */}
      <div className="absolute inset-x-4 bottom-4 z-30 rounded-2xl bg-quito-azul/90 px-4 py-3 text-white shadow-xl backdrop-blur-md lg:inset-x-6">
        <div className="flex flex-wrap items-center gap-4">
          <button onClick={() => setJugando((v) => !v)} className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold ${jugando ? 'bg-quito-rojo' : 'bg-white text-quito-azul'}`}>
            {jugando ? <Pause className="size-4" /> : <Play className="size-4" />}{jugando ? 'Pausar' : 'Reproducir el día'}
          </button>
          <div className="flex items-center gap-2">
            <IconoHora className="size-5 text-quito-oro" />
            <span className="display w-[5ch] text-3xl font-extrabold tabular">{hhmm(minuto)}</span>
          </div>
          <div className="min-w-[200px] flex-1">
            <Slider aria-label="Hora del día" min={INICIO_SERVICIO} max={FIN_SERVICIO} step={5} value={[minuto]} onValueChange={([v]) => { setJugando(false); setMinuto(v) }} />
            <div className="mt-1 flex justify-between text-[11px] text-white/60"><span>05:30</span><span>Pico mañana</span><span>Mediodía</span><span>Pico tarde</span><span>23:00</span></div>
          </div>
          {estado && <span className="text-sm text-white/80"><strong className="text-white tabular">{estado.personasEsperando.toLocaleString('es-EC')}</strong> personas en el corredor</span>}
        </div>
      </div>
    </div>
  )
}

function Grupo({ valor, onCambio, opciones, id }) {
  return (
    <div className="flex rounded-full bg-white/90 p-1 shadow-lg backdrop-blur">
      {opciones.map(([k, Icon, t]) => (
        <button key={k} onClick={() => onCambio(k)} aria-pressed={valor === k} className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${valor === k ? 'text-white' : 'text-pizarra hover:text-tinta'}`}>
          {valor === k && <motion.span layoutId={`grupo-${id}`} className="absolute inset-0 rounded-full bg-quito-azul" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
          {Icon && <Icon className="relative size-4" />}<span className="relative">{t}</span>
        </button>
      ))}
    </div>
  )
}

function PanelSeguimiento({ canal, codigo, minuto, onCambiarUnidad }) {
  const [info, setInfo] = useState(canal.ultimo)
  useEffect(() => canal.suscribir(setInfo), [canal])
  return <SeguimientoTrole info={info?.codigo === codigo ? info : null} minuto={minuto} onCambiarUnidad={onCambiarUnidad} />
}
