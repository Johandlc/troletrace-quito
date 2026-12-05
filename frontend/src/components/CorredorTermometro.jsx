// El corredor del Trolebús dibujado de norte (arriba, El Labrador) a sur (abajo, Quitumbe), a escala de km.
// Cada parada es un punto del color de su ocupación y una barra con las personas esperando.
// El tramo que vas a recorrer se pinta en oro y la parada recomendada late.
import { motion } from 'motion/react'
import { colorPct } from '@/lib/colores'

export function CorredorTermometro({ paradas, destinoId, recomendadaId, candidatas = [], alto = 900, onElegir }) {
  if (!paradas?.length) return null
  const kmMax = Math.max(...paradas.map((p) => p.km)) || 1
  const top = 18; const bottom = 18
  const y = (km) => top + (km / kmMax) * (alto - top - bottom)
  const xLinea = 26
  const destino = paradas.find((p) => p.paradaId === destinoId)
  const rec = paradas.find((p) => p.paradaId === recomendadaId)
  const set = new Set(candidatas)
  return (
    <svg viewBox={`0 0 360 ${alto}`} className="h-auto w-full" role="img" aria-label="Ocupación de las paradas a lo largo del corredor">
      <line x1={xLinea} x2={xLinea} y1={top} y2={alto - bottom} stroke="#00205B" strokeWidth="6" strokeLinecap="round" />
      {rec && destino && (
        <motion.line x1={xLinea} x2={xLinea} y1={y(rec.km)} y2={y(destino.km)} stroke="#E7CD54" strokeWidth="6" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: 'easeInOut' }} key={`${rec.paradaId}-${destino.paradaId}`} />
      )}
      {paradas.map((p) => {
        const cy = y(p.km)
        const ancho = Math.min(p.ocupacionPct, 150) / 150 * 150
        const esRec = p.paradaId === recomendadaId
        const esDest = p.paradaId === destinoId
        const resaltada = esRec || esDest || set.has(p.paradaId)
        const grande = p.tipo !== 'PARADA'
        return (
          <g key={p.paradaId} className={onElegir ? 'cursor-pointer' : ''} onClick={() => onElegir?.(p.paradaId)}>
            <title>{`${p.nombre}: ${p.personas} personas (${p.ocupacionPct} %) · ${p.minutosAlDestino} min al destino`}</title>
            <rect x={xLinea + 14} y={cy - 4} width={150} height={8} rx={4} fill="#EEF2F9" />
            <motion.rect x={xLinea + 14} y={cy - 4} height={8} rx={4} fill={colorPct(p.ocupacionPct)}
              initial={false} animate={{ width: Math.max(2, ancho) }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
            {esRec && <circle cx={xLinea} cy={cy} r={11} fill="#E7CD54" className="latido" />}
            <circle cx={xLinea} cy={cy} r={grande ? 8 : 5.5} fill={esDest ? '#E4002B' : '#fff'} stroke={esRec ? '#E7CD54' : colorPct(p.ocupacionPct)} strokeWidth={esRec ? 4 : 3} />
            <text x={xLinea + 172} y={cy + 4} fontSize={resaltada ? 13 : 11.5} fontWeight={resaltada ? 700 : 400} fill={resaltada ? '#00205B' : '#4A5675'}>
              {p.nombre}
            </text>
            <text x={354} y={cy + 4} fontSize="11" textAnchor="end" fill="#4A5675" className="tabular">{esDest ? 'destino' : `${Math.round(p.minutosAlDestino)}′`}</text>
          </g>
        )
      })}
    </svg>
  )
}
