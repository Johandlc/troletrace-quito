// Curva del día (Visx): personas esperando en todo el corredor, por sector, cada 15 minutos.
import { AreaClosed, LinePath, Line } from '@visx/shape'
import { scaleLinear } from '@visx/scale'
import { AxisBottom, AxisLeft } from '@visx/axis'
import { GridRows } from '@visx/grid'
import { curveMonotoneX } from '@visx/curve'
import { LinearGradient } from '@visx/gradient'
import { Ancho } from './Ancho'
import { hhmm } from '@/lib/modelo'

const SECTORES = [
  { id: 'SUR', color: '#E4002B', nombre: 'Sur' },
  { id: 'CENTRO', color: '#E3B505', nombre: 'Centro' },
  { id: 'NORTE', color: '#2F5FB3', nombre: 'Norte' },
]

function Lienzo({ serie, ancho, alto, marcador }) {
  const m = { t: 10, r: 12, b: 28, l: 44 }
  const minutos = serie.map((d) => d.minuto)
  const x = scaleLinear({ domain: [Math.min(...minutos), Math.max(...minutos)], range: [m.l, ancho - m.r] })
  const max = Math.max(...serie.map((d) => d.SUR + d.CENTRO + d.NORTE), 1)
  const y = scaleLinear({ domain: [0, max * 1.1], range: [alto - m.b, m.t], nice: true })
  const total = (d) => d.SUR + d.CENTRO + d.NORTE
  return (
    <svg width={ancho} height={alto} role="img" aria-label="Personas esperando a lo largo del día">
      <LinearGradient id="cd-total" from="#00205B" to="#00205B" fromOpacity={0.18} toOpacity={0.02} />
      <GridRows scale={y} left={m.l} width={ancho - m.l - m.r} stroke="#E4EAF4" numTicks={4} />
      <AreaClosed data={serie} x={(d) => x(d.minuto)} y={(d) => y(total(d))} yScale={y} curve={curveMonotoneX} fill="url(#cd-total)" />
      <LinePath data={serie} x={(d) => x(d.minuto)} y={(d) => y(total(d))} curve={curveMonotoneX} stroke="#00205B" strokeWidth={2.5} />
      {SECTORES.map((s) => (
        <LinePath key={s.id} data={serie} x={(d) => x(d.minuto)} y={(d) => y(d[s.id])} curve={curveMonotoneX} stroke={s.color} strokeWidth={1.6} strokeDasharray="5 4" />
      ))}
      {marcador != null && <Line from={{ x: x(marcador), y: m.t }} to={{ x: x(marcador), y: alto - m.b }} stroke="#E7CD54" strokeWidth={3} />}
      <AxisLeft scale={y} left={m.l} numTicks={4} stroke="#D5DDEB" tickStroke="#D5DDEB" tickLabelProps={{ fill: '#4A5675', fontSize: 11 }} tickFormat={(v) => v.toLocaleString('es-EC')} />
      <AxisBottom scale={x} top={alto - m.b} numTicks={8} stroke="#D5DDEB" tickStroke="#D5DDEB" tickFormat={(v) => hhmm(v)} tickLabelProps={{ fill: '#4A5675', fontSize: 11 }} />
    </svg>
  )
}

export function CurvaDia({ serie, alto = 240, marcador }) {
  if (!serie?.length) return null
  return (
    <div>
      <Ancho>{(w) => <Lienzo serie={serie} ancho={w} alto={alto} marcador={marcador} />}</Ancho>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-pizarra">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5 bg-quito-azul" />Total del corredor</span>
        {SECTORES.map((s) => <span key={s.id} className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5" style={{ background: s.color }} />{s.nombre}</span>)}
      </div>
    </div>
  )
}

/** Agrupa la serie de la simulación (minuto, paradaId, personas) por sector. */
export function agruparPorSector(serie, paradas) {
  const sector = new Map(paradas.map((p) => [p.id, p.sector]))
  const porMin = new Map()
  for (const s of serie) {
    const d = porMin.get(s.minuto) ?? { minuto: s.minuto, SUR: 0, CENTRO: 0, NORTE: 0 }
    d[sector.get(s.paradaId) ?? 'CENTRO'] += s.personas
    porMin.set(s.minuto, d)
  }
  return [...porMin.values()].sort((a, b) => a.minuto - b.minuto)
}
