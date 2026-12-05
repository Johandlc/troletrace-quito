// Circuitos del Trolebús, sus paradas y el tiempo estimado hasta la estación El Labrador.
import { useEffect, useMemo, useState } from 'react'
import { Timeline } from '@mantine/core'
import { Clock3, Repeat2 } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { NivelBadge } from '@/components/ui/badge'
import { minutoQuito, INICIO_SERVICIO, FIN_SERVICIO } from '@/lib/modelo'

export default function Rutas() {
  const { rutas, paradas, version } = useStore()
  const [ahora, setAhora] = useState(null)
  const [pico, setPico] = useState(null)
  const [valle, setValle] = useState(null)
  const labrador = paradas.find((p) => p.orden === 1)

  useEffect(() => {
    const m = Math.min(Math.max(minutoQuito(), INICIO_SERVICIO), FIN_SERVICIO)
    Promise.all([api.estado(m), api.estado(7 * 60 + 30), api.estado(11 * 60)]).then(([a, b, c]) => { setAhora(a); setPico(b); setValle(c) })
  }, [version])

  const porId = useMemo(() => new Map((ahora?.paradas ?? []).map((p) => [p.paradaId, p])), [ahora])
  const maxMin = Math.max(1, ...(pico?.paradas ?? []).map((p) => p.minutosAlDestino))

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <h1 className="text-4xl font-extrabold text-quito-azul">Rutas, paradas y tiempo a El Labrador</h1>
      <p className="mt-2 max-w-[70ch] text-pizarra">El corredor central mide unos 20 km y tiene 35 paradas entre El Labrador y Quitumbe. Los tiempos incluyen la marcha, las detenciones y la espera según la gente que hay en cada parada.</p>

      <Tabs defaultValue="tiempos" className="mt-6">
        <TabsList>
          <TabsTrigger value="tiempos">Tiempo hasta El Labrador</TabsTrigger>
          {rutas.map((r) => <TabsTrigger key={r.id} value={String(r.id)}>{r.codigo}: {r.nombre}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="tiempos">
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-linea text-left text-pizarra">
                <th className="p-3 font-semibold">Parada</th><th className="p-3 font-semibold">Km</th><th className="p-3 font-semibold">Ahora</th>
                <th className="p-3 font-semibold">Comparación pico (07:30) y valle (11:00)</th><th className="p-3 text-right font-semibold">Ahora a El Labrador</th>
              </tr></thead>
              <tbody>
                {(ahora?.paradas ?? []).map((p, i) => {
                  const pp = pico?.paradas[i]; const pv = valle?.paradas[i]
                  return (
                    <tr key={p.paradaId} className="border-b border-linea/70 last:border-0">
                      <td className="p-3"><div className="font-semibold text-tinta">{p.nombre}</div>{p.conexiones && <div className="text-xs text-pizarra">{p.conexiones}</div>}</td>
                      <td className="p-3 tabular text-pizarra">{p.km.toFixed(1)}</td>
                      <td className="p-3"><NivelBadge nivel={p.nivel} pct={p.ocupacionPct} /></td>
                      <td className="p-3">
                        {pp && pv && (
                          <div className="flex flex-col gap-1">
                            <Barra valor={pp.minutosAlDestino} max={maxMin} color="#E4002B" texto={`${Math.round(pp.minutosAlDestino)} min en pico`} />
                            <Barra valor={pv.minutosAlDestino} max={maxMin} color="#2F5FB3" texto={`${Math.round(pv.minutosAlDestino)} min en valle`} />
                          </div>
                        )}
                      </td>
                      <td className="display p-3 text-right text-xl font-bold tabular text-quito-azul">{p.paradaId === labrador?.id ? '—' : `${Math.round(p.minutosAlDestino)}′`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        {rutas.map((r) => {
          const a = paradas.find((p) => p.id === r.paradaOrigenId); const b = paradas.find((p) => p.id === r.paradaDestinoId)
          if (!a || !b) return null
          const [ini, fin] = a.orden < b.orden ? [a.orden, b.orden] : [b.orden, a.orden]
          const tramo = paradas.filter((p) => p.orden >= ini && p.orden <= fin).sort((x, y) => y.orden - x.orden) // de sur a norte
          return (
            <TabsContent key={r.id} value={String(r.id)}>
              <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
                <Card className="p-5" style={{ borderTop: `6px solid ${r.color}` }}>
                  <div className="display text-5xl font-extrabold" style={{ color: r.color === '#E7CD54' ? '#00205B' : r.color }}>{r.codigo}</div>
                  <h2 className="mt-1 text-2xl font-bold text-tinta">{r.nombre}</h2>
                  <p className="mt-1 text-pizarra">{r.descripcion}</p>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div><dt className="flex items-center gap-1 text-pizarra"><Repeat2 className="size-4" />Frecuencia</dt><dd className="font-bold text-tinta">cada {r.frecuenciaMin} min</dd></div>
                    <div><dt className="flex items-center gap-1 text-pizarra"><Clock3 className="size-4" />Horario</dt><dd className="font-bold text-tinta">{r.horaInicio?.slice(0, 5)} a {r.horaFin?.slice(0, 5)}</dd></div>
                    <div><dt className="text-pizarra">Paradas</dt><dd className="font-bold text-tinta">{tramo.length}</dd></div>
                    <div><dt className="text-pizarra">Recorrido</dt><dd className="font-bold text-tinta">{Math.abs(a.kmDesdeLabrador - b.kmDesdeLabrador).toFixed(1)} km</dd></div>
                  </dl>
                </Card>
                <Card className="p-5">
                  <Timeline active={tramo.length} bulletSize={18} lineWidth={3} color="quito">
                    {tramo.map((p) => {
                      const e = porId.get(p.id)
                      return (
                        <Timeline.Item key={p.id} title={<span className="font-bold text-tinta">{p.nombre}</span>}>
                          <div className="flex flex-wrap items-center gap-2 text-sm text-pizarra">
                            {e && <NivelBadge nivel={e.nivel} pct={e.ocupacionPct} />}
                            {e && p.id !== labrador?.id && <span>{Math.round(e.minutosAlDestino)} min a El Labrador</span>}
                            {p.conexiones && <span>{p.conexiones}</span>}
                          </div>
                        </Timeline.Item>
                      )
                    })}
                  </Timeline>
                </Card>
              </div>
            </TabsContent>
          )
        })}
      </Tabs>
    </div>
  )
}

function Barra({ valor, max, color, texto }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-40 overflow-hidden rounded-full bg-cielo"><div className="h-full rounded-full" style={{ width: `${(valor / max) * 100}%`, background: color }} /></div>
      <span className="text-xs text-pizarra tabular">{texto}</span>
    </div>
  )
}
