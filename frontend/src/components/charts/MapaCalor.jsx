// Mapa de calor (Visx): filas = paradas de norte a sur, columnas = horas del día, color = ocupación promedio.
import { useState } from 'react'
import { Group } from '@visx/group'
import { scaleBand } from '@visx/scale'
import { Ancho } from './Ancho'
import { colorPct } from '@/lib/colores'

function Lienzo({ datos, ancho }) {
  const [hover, setHover] = useState(null)
  const izq = 150; const arriba = 24; const filaAlto = 15
  const alto = arriba + datos.filas.length * filaAlto + 4
  const x = scaleBand({ domain: datos.horas, range: [izq, ancho - 6], padding: 0.08 })
  const y = scaleBand({ domain: datos.filas.map((f) => f.paradaId), range: [arriba, alto - 4], padding: 0.1 })
  return (
    <div className="relative">
      <svg width={ancho} height={alto} role="img" aria-label="Ocupación promedio por parada y hora">
        {datos.horas.map((h) => (
          <text key={h} x={x(h) + x.bandwidth() / 2} y={14} fontSize="11" textAnchor="middle" fill="#4A5675" className="tabular">{h}h</text>
        ))}
        {datos.filas.map((f) => (
          <Group key={f.paradaId} top={y(f.paradaId)}>
            <text x={izq - 8} y={y.bandwidth() / 2 + 4} fontSize="11" textAnchor="end" fill="#0E1A38">{f.nombre}</text>
            {f.ocupacionPct.map((v, i) => (
              <rect key={i} x={x(datos.horas[i])} width={x.bandwidth()} height={y.bandwidth()} rx={3}
                fill={v === 0 ? '#EEF2F9' : colorPct(v)} opacity={v === 0 ? 1 : 0.25 + Math.min(v, 130) / 130 * 0.75}
                onMouseEnter={() => setHover({ f, h: datos.horas[i], v, cx: x(datos.horas[i]), cy: y(f.paradaId) })} onMouseLeave={() => setHover(null)} />
            ))}
          </Group>
        ))}
      </svg>
      {hover && (
        <div className="pointer-events-none absolute z-10 rounded-lg bg-tinta px-3 py-2 text-xs text-white" style={{ left: Math.min(hover.cx, ancho - 170), top: hover.cy + 20 }}>
          <strong>{hover.f.nombre}</strong>, {hover.h}:00 a {hover.h}:59<br />{hover.v} % de ocupación promedio
        </div>
      )}
    </div>
  )
}

export function MapaCalor({ datos }) {
  if (!datos) return null
  return <Ancho>{(w) => <Lienzo datos={datos} ancho={w} />}</Ancho>
}
