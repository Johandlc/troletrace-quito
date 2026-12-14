// El corredor del Trolebús dibujado con su forma real (OpenStreetMap) para la pantalla de inicio de sesión.
// Las 35 paradas llevan el color de su afluencia estimada para esta hora (mismo modelo de demanda que la app).
// Al abrir, la línea se traza de norte a sur y las paradas aparecen en orden: es la única animación.
import { useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import geometria from '../../../database/datos/paradas-trolebus.json'
import { hhmm, minutoQuito, nivelDe, personasEn, INICIO_SERVICIO, FIN_SERVICIO } from '@/lib/modelo'

const COLOR = { BAJA: '#3D7BD9', MEDIA: '#E3B505', ALTA: '#F07D1A', CRITICA: '#E4002B' }
export const NIVELES = [['BAJA', 'Holgada'], ['MEDIA', 'Media'], ['ALTA', 'Llena'], ['CRITICA', 'Saturada']]
const ROTULOS = { 'TR-01': 'El Labrador', 'TR-03': 'La Y', 'TR-08': 'La Colón', 'TR-11': 'El Ejido', 'TR-15': 'Plaza Chica', 'TR-22': 'El Recreo', 'TR-28': 'Solanda', 'TR-35': 'Quitumbe' }

const W = 330
const H = 720
const PAD = 18

/** Proyección equirectangular a la caja W×H manteniendo la proporción real. */
function proyectar(puntos) {
  const lats = puntos.map((p) => p[0]); const lons = puntos.map((p) => p[1])
  const k = Math.cos(((Math.max(...lats) + Math.min(...lats)) / 2) * Math.PI / 180)
  const ancho = (Math.max(...lons) - Math.min(...lons)) * k
  const alto = Math.max(...lats) - Math.min(...lats)
  const escala = Math.min((W - 2 * PAD) / ancho, (H - 2 * PAD) / alto)
  const x0 = (W - ancho * escala) / 2; const y0 = (H - alto * escala) / 2
  return ([lat, lon]) => [x0 + (lon - Math.min(...lons)) * k * escala, y0 + (Math.max(...lats) - lat) * escala]
}

export function useMinutoQuito() {
  const [m, setM] = useState(() => minutoQuito())
  useEffect(() => { const t = setInterval(() => setM(minutoQuito()), 60000); return () => clearInterval(t) }, [])
  return m
}

export default function CorredorPortada({ minuto }) {
  const quieto = useReducedMotion()
  const enServicio = minuto >= INICIO_SERVICIO && minuto <= FIN_SERVICIO
  const { trazo, paradas } = useMemo(() => {
    const linea = geometria.lineaSur
    const xy = proyectar([...linea, ...geometria.paradas.map((p) => [p[3], p[4]])])
    const trazo = linea.map((p, i) => `${i ? 'L' : 'M'}${xy(p).map((v) => v.toFixed(1)).join(' ')}`).join(' ')
    const paradas = geometria.paradas.map(([codigo, nombre, tipo, lat, lon, sector, , capacidad], i) => {
      const [x, y] = xy([lat, lon])
      const pct = enServicio ? (personasEn(capacidad, sector, tipo, minuto, 1, 0) * 100) / capacidad : 0
      return { codigo, nombre, x, y, i, r: tipo === 'PARADA' ? 4.5 : 7.5, nivel: nivelDe(pct), rotulo: ROTULOS[codigo] }
    })
    return { trazo, paradas }
  }, [minuto, enServicio])

  return (
    <figure className="relative h-full w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full overflow-visible" role="img"
        aria-label={`Corredor del Trolebús de El Labrador a Quitumbe, ${paradas.length} paradas${enServicio ? `, afluencia estimada a las ${hhmm(minuto)}` : ''}`}>
        <motion.path d={trazo} fill="none" stroke="white" strokeOpacity="0.12" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round"
          initial={quieto ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1] }} />
        <motion.path d={trazo} fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
          initial={quieto ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1] }} />
        {paradas.map((p) => (
          <motion.g key={p.codigo} initial={quieto ? false : { opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: quieto ? 0 : 0.25 + p.i * 0.035, duration: 0.3 }} style={{ transformOrigin: `${p.x}px ${p.y}px` }}>
            {enServicio && (p.nivel === 'CRITICA' || p.nivel === 'ALTA') && <circle cx={p.x} cy={p.y} r={p.r + 5} fill={COLOR[p.nivel]} className="latido" />}
            <circle cx={p.x} cy={p.y} r={p.r} fill={enServicio ? COLOR[p.nivel] : '#8FA3CC'} stroke="white" strokeWidth="2" />
            {p.rotulo && (
              <text x={p.x - (p.r + 9)} y={p.y + 4} textAnchor="end"
                className="fill-white font-sans text-[15px] font-semibold" style={{ paintOrder: 'stroke', stroke: '#00205B', strokeWidth: 4 }}>{p.rotulo}</text>
            )}
          </motion.g>
        ))}
      </svg>
    </figure>
  )
}
