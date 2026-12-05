// Panel en vivo del trolebús seguido: unidad, velocidad, estado, progreso, llegadas a las próximas
// paradas y un minimapa del corredor con su posición. Los datos llegan ~4 veces por segundo desde la escena 3D.
import { useMemo } from 'react'
import { motion } from 'motion/react'
import { ChevronLeft, ChevronRight, CircleStop, Gauge, MapPin, Clock3, Users } from 'lucide-react'
import geometria from '../../../database/datos/paradas-trolebus.json'
import { proyectar } from '@/lib/geo3d'
import { NivelBadge } from '@/components/ui/badge'
import { hhmm } from '@/lib/modelo'

const DESTINO = { norte: 'El Labrador', sur: 'Terminal Quitumbe' }
const ORIGEN = { norte: 'Terminal Quitumbe', sur: 'El Labrador' }

function Velocimetro({ kmh }) {
  const max = 50; const a = Math.min(1, kmh / max)
  const r = 34; const largo = Math.PI * r
  return (
    <svg viewBox="0 0 84 50" className="h-[50px] w-[84px]" aria-label={`${kmh} km/h`}>
      <path d="M8 44 A34 34 0 0 1 76 44" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="7" strokeLinecap="round" />
      <path d="M8 44 A34 34 0 0 1 76 44" fill="none" stroke="#E7CD54" strokeWidth="7" strokeLinecap="round" strokeDasharray={largo} strokeDashoffset={largo * (1 - a)} style={{ transition: 'stroke-dashoffset .3s' }} />
      <text x="42" y="40" textAnchor="middle" className="fill-white font-bold" style={{ font: '700 17px var(--font-display, sans-serif)' }}>{kmh}</text>
    </svg>
  )
}

function Minimapa({ info }) {
  const { caminoSur, caminoNorte, caja } = useMemo(() => {
    const ps = geometria.lineaSur.map(([la, lo]) => proyectar(la, lo))
    const pn = geometria.lineaNorte.map(([la, lo]) => proyectar(la, lo))
    const xs = [...ps, ...pn].map((p) => p[0]); const zs = [...ps, ...pn].map((p) => p[1])
    const c = { x0: Math.min(...xs) - 3, x1: Math.max(...xs) + 3, z0: Math.min(...zs) - 3, z1: Math.max(...zs) + 3 }
    const d = (pts, dx = 0) => pts.map(([x, z], i) => `${i ? 'L' : 'M'}${(x + dx).toFixed(1)} ${z.toFixed(1)}`).join('')
    return { caminoSur: d(ps), caminoNorte: d(pn, 0.9), caja: c }
  }, [])
  return (
    <svg viewBox={`${caja.x0} ${caja.z0} ${caja.x1 - caja.x0} ${caja.z1 - caja.z0}`} className="h-[92px] w-auto shrink-0" aria-label="Posición del trolebús en el corredor">
      <path d={caminoSur} fill="none" stroke={info.sentido === 'sur' ? '#E4002B' : 'rgba(255,255,255,.25)'} strokeWidth="1.6" />
      <path d={caminoNorte} fill="none" stroke={info.sentido === 'norte' ? '#5C8CE0' : 'rgba(255,255,255,.25)'} strokeWidth="1.6" />
      {info.llegadas.slice(0, 1).map((p) => <circle key={p.id} cx={p.x} cy={p.z} r="2.2" fill="#fff" />)}
      {info.x != null && (
        <g transform={`translate(${info.x} ${info.z})`}>
          <circle r="6" fill="#E7CD54" opacity=".3"><animate attributeName="r" values="3;8;3" dur="1.6s" repeatCount="indefinite" /></circle>
          <circle r="3" fill="#E7CD54" stroke="#00205B" strokeWidth="1" />
        </g>
      )}
    </svg>
  )
}

export function SeguimientoTrole({ info, minuto, onCambiarUnidad }) {
  if (!info?.llegadas) {
    return <div className="rounded-2xl bg-quito-azul/90 p-4 text-white/80 backdrop-blur-md">Subiendo al trolebús…</div>
  }
  const i = info.unidades.indexOf(info.codigo)
  const mover = (d) => onCambiarUnidad(info.unidades[(i + d + info.unidades.length) % info.unidades.length])
  const prox = info.proxima
  const llegadaFinal = hhmm(Math.round(minuto + info.minutosAlFinal) % 1440)
  return (
    <motion.div initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} className="w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-quito-azul/92 text-white shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 pb-3 pt-4">
        <button onClick={() => mover(-1)} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Unidad anterior"><ChevronLeft className="size-4" /></button>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-white/60">Trolebús articulado eléctrico</p>
          <p className="display truncate text-xl font-extrabold">Unidad {info.codigo}</p>
          <p className="truncate text-xs text-white/70">{ORIGEN[info.sentido]} → {DESTINO[info.sentido]}</p>
        </div>
        <button onClick={() => mover(1)} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Unidad siguiente"><ChevronRight className="size-4" /></button>
      </div>

      <div className="flex items-center gap-3 px-4 py-3">
        <Velocimetro kmh={info.velocidadKmh} />
        <div className="min-w-0 flex-1 text-sm">
          <p className="flex items-center gap-1.5 font-semibold">
            {info.detenido ? <><CircleStop className="size-4 text-quito-oro" />Detenido en {prox?.nombre}</> : <><Gauge className="size-4 text-quito-oro" />En marcha a {info.velocidadKmh} km/h</>}
          </p>
          {prox && !info.detenido && <p className="mt-0.5 text-white/70">Próxima: <strong className="text-white">{prox.nombre}</strong> a {prox.metros < 1000 ? `${prox.metros} m` : `${(prox.metros / 1000).toFixed(1)} km`}</p>}
          {info.cargaPct != null && <p className="mt-0.5 flex items-center gap-1 text-white/70"><Users className="size-3.5" />Carga estimada {info.cargaPct} %</p>}
        </div>
        <Minimapa info={info} />
      </div>

      <div className="px-4">
        <div className="flex justify-between text-[11px] text-white/60"><span>{info.kmRecorridos.toFixed(1)} km</span><span>Llega a {DESTINO[info.sentido]} ~{llegadaFinal}</span><span>{info.kmTotales.toFixed(1)} km</span></div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-quito-oro transition-[width] duration-300" style={{ width: `${(info.progreso * 100).toFixed(2)}%` }} /></div>
      </div>

      <div className="mt-3 px-4 pb-4">
        <p className="mb-2 text-xs font-semibold text-quito-oro">Próximas paradas, en vivo</p>
        <ol className="scroll-fino max-h-[min(15rem,calc(100vh-30rem))] overflow-y-auto pr-1">
          {info.llegadas.slice(0, 8).map((p, k) => (
            <li key={p.id} className="relative flex items-start gap-2.5 pb-2.5 pl-1">
              {k < Math.min(8, info.llegadas.length) - 1 && <span aria-hidden className="absolute left-[9px] top-4 h-full w-px bg-white/20" />}
              <span className={`relative mt-1 grid size-[11px] shrink-0 place-items-center rounded-full ${k === 0 ? 'bg-quito-oro' : 'border border-white/50 bg-quito-azul'}`} />
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm ${k === 0 ? 'font-bold' : 'font-semibold text-white/90'}`}>{p.nombre}</p>
                <p className="flex items-center gap-1.5 text-[11px] text-white/60"><Clock3 className="size-3" />{p.enParada ? 'ahora' : p.minutos < 1 ? 'llegando' : `${Math.round(p.minutos)} min · ${hhmm(Math.round(minuto + p.minutos) % 1440)}`}</p>
              </div>
              <NivelBadge nivel={p.nivel} pct={p.ocupacionPct} />
            </li>
          ))}
          {!info.llegadas.length && <li className="flex items-center gap-2 text-sm text-white/70"><MapPin className="size-4" />Llegó a {DESTINO[info.sentido]}</li>}
        </ol>
      </div>
    </motion.div>
  )
}
