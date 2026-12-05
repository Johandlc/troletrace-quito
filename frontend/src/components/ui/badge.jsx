import { cn } from '@/lib/utils'
import { NIVEL } from '@/lib/colores'

export function Badge({ className, ...p }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full border border-linea bg-white px-2.5 py-0.5 text-xs font-semibold text-pizarra', className)} {...p} />
}

/** Insignia de nivel de ocupación (Holgada / Moderada / Llena / Saturada). */
export function NivelBadge({ nivel, pct, className }) {
  const n = NIVEL[nivel] ?? NIVEL.BAJA
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold', className)} style={{ background: n.fondo, color: nivel === 'MEDIA' ? '#7A5D00' : n.color }}>
      <span className="size-2 rounded-full" style={{ background: n.color }} />
      {n.texto}{pct != null && <span className="tabular font-semibold opacity-80">{pct} %</span>}
    </span>
  )
}
