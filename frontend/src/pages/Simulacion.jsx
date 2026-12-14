// Simulación de afluencia: genera 10 000 registros (o los que indiques), los guarda y reproduce el día.
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { NumberInput, TextInput } from '@mantine/core'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Play, Pause, FlaskConical, CloudRain } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { CurvaDia, agruparPorSector } from '@/components/charts/CurvaDia'
import { colorPct } from '@/lib/colores'
import { hhmm } from '@/lib/modelo'

const esquemaSimulacion = z.object({
  cantidad: z.number({ error: 'Escribe un número' }).int('Entero').min(100, 'Mínimo 100').max(200000, 'Máximo 200 000'),
  semilla: z.number({ error: 'Escribe un número' }).int('Entero').min(1, 'Mínimo 1'),
  nombre: z.string().trim().max(100, 'Máximo 100 caracteres'),
  lluvia: z.boolean(),
})

export default function Simulacion() {
  const { paradas, avisar, refrescar, puedeEditar, version } = useStore()
  // formulario reactivo (React Hook Form + Zod)
  const { control, handleSubmit, watch, formState: { errors, isValid } } = useForm({
    resolver: zodResolver(esquemaSimulacion), mode: 'onChange', defaultValues: { cantidad: 10000, semilla: 20261202, lluvia: false, nombre: '' },
  })
  const cantidad = Number(watch('cantidad')) || 0
  const [corriendo, setCorriendo] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [simId, setSimId] = useState(null)
  const [serie, setSerie] = useState([])
  const [paso, setPaso] = useState(0)
  const [jugando, setJugando] = useState(false)

  useEffect(() => {
    api.resumen().then((r) => r.ultimaSimulacionId && setSimId(r.ultimaSimulacionId))
  }, [version])
  useEffect(() => {
    if (simId) api.serie(simId, 15).then((s) => { setSerie(s); setPaso(0) })
  }, [simId])

  const minutos = useMemo(() => [...new Set(serie.map((s) => s.minuto))].sort((a, b) => a - b), [serie])
  const porSector = useMemo(() => agruparPorSector(serie, paradas), [serie, paradas])
  const actual = minutos[paso]
  const fotograma = useMemo(() => new Map(serie.filter((s) => s.minuto === actual).map((s) => [s.paradaId, s.personas])), [serie, actual])

  useEffect(() => {
    if (!jugando || !minutos.length) return
    const id = setInterval(() => setPaso((p) => (p + 1) % minutos.length), 450)
    return () => clearInterval(id)
  }, [jugando, minutos.length])

  const ejecutar = async ({ cantidad, semilla, lluvia, nombre }) => {
    setCorriendo(true)
    try {
      const r = await api.ejecutarSimulacion({ cantidad, semilla, factorLluvia: lluvia ? 1.2 : 1, nombre: nombre.trim() || null, reemplazarAnteriores: true })
      setResultado(r)
      setSimId(r.simulacion.id)
      avisar(`Simulación completada: ${r.simulacion.registrosGenerados.toLocaleString('es-EC')} registros guardados`)
      refrescar()
    } catch (e) {
      avisar(e.message, 'error')
    } finally {
      setCorriendo(false)
    }
  }

  const orden = [...paradas].sort((a, b) => a.orden - b.orden)
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <h1 className="text-4xl font-extrabold text-quito-azul">Simulación de un día de servicio</h1>
      <p className="mt-2 max-w-[70ch] text-pizarra">Genera registros de afluencia para todas las paradas entre 05:30 y 23:00 con el modelo de demanda: el sur se llena en la mañana, el norte y el centro en la tarde, y el Centro Histórico al mediodía. Todo se guarda en la tabla afluencia.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card>
          <CardHeader><CardTitle>Parámetros</CardTitle></CardHeader>
          <CardContent>
           <form onSubmit={handleSubmit(ejecutar)} noValidate className="flex flex-col gap-4">
            <Controller name="cantidad" control={control} render={({ field }) => (
              <NumberInput label="Registros a generar" withAsterisk value={field.value} onChange={field.onChange} onBlur={field.onBlur} allowDecimal={false} step={1000} thousandSeparator="." decimalSeparator="," error={errors.cantidad?.message} />
            )} />
            <Controller name="semilla" control={control} render={({ field }) => (
              <NumberInput label="Semilla (misma semilla, mismos datos)" withAsterisk value={field.value} onChange={field.onChange} onBlur={field.onBlur} allowDecimal={false} error={errors.semilla?.message} />
            )} />
            <Controller name="nombre" control={control} render={({ field }) => (
              <TextInput label="Nombre (opcional)" placeholder="Ej.: Lunes con lluvia" {...field} error={errors.nombre?.message} />
            )} />
            <label className="flex items-center justify-between gap-3 text-sm font-semibold text-tinta">
              <span className="flex items-center gap-2"><CloudRain className="size-4 text-quito-azul-500" />Día lluvioso (+20 % de espera)</span>
              <Controller name="lluvia" control={control} render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />
            </label>
            <Button type="submit" variant="rojo" size="lg" disabled={corriendo || !puedeEditar || !isValid}><FlaskConical />{corriendo ? 'Generando…' : `Generar ${cantidad.toLocaleString('es-EC')} registros`}</Button>
           </form>
            {!puedeEditar && <p className="text-xs text-pizarra">Sólo el administrador puede ejecutar simulaciones.</p>}
            <p className="text-xs text-pizarra">Reemplaza la simulación anterior. Los registros manuales, SOAP y de sensores se conservan.</p>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          {resultado && (
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius)] border border-linea bg-linea md:grid-cols-4">
              <Celda valor={resultado.simulacion.registrosGenerados.toLocaleString('es-EC')} texto="registros guardados" />
              <Celda valor={`${resultado.simulacion.duracionMs} ms`} texto="tiempo de generación" />
              <Celda valor={resultado.maximoPersonas} texto={`máximo en una parada (promedio ${resultado.promedioPersonas})`} />
              <Celda valor={resultado.alertasGeneradas} texto="alertas de congestión" />
            </div>
          )}

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><CardTitle>Reproducción del día</CardTitle><CardDescription>Cada barra es una parada, de El Labrador (izquierda) a Quitumbe (derecha).</CardDescription></div>
                <div className="flex items-center gap-3">
                  <span className="display text-3xl font-bold tabular text-quito-azul">{actual != null ? hhmm(actual) : '--:--'}</span>
                  <Button onClick={() => setJugando((v) => !v)} disabled={!minutos.length}>{jugando ? <Pause /> : <Play />}{jugando ? 'Pausar' : 'Reproducir'}</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex h-56 items-end gap-[3px] border-b-4 border-quito-azul">
                {orden.map((p) => {
                  const v = fotograma.get(p.id) ?? 0
                  const pct = (v * 100) / p.capacidad
                  return (
                    <div key={p.id} className="group relative flex h-full flex-1 items-end" title={`${p.nombre}: ${v} personas (${Math.round(pct)} %)`}>
                      <motion.div className="w-full rounded-t-md" style={{ background: colorPct(pct) }} animate={{ height: `${Math.min(pct, 140) / 140 * 100}%` }} transition={{ type: 'spring', stiffness: 140, damping: 22 }} />
                    </div>
                  )
                })}
              </div>
              <div className="mt-1 flex justify-between text-xs text-pizarra"><span>El Labrador</span><span>Centro Histórico</span><span>El Recreo</span><span>Quitumbe</span></div>
              {minutos.length > 0 && <Slider className="mt-4" aria-label="Momento del día" min={0} max={minutos.length - 1} step={1} value={[paso]} onValueChange={([v]) => { setJugando(false); setPaso(v) }} />}
              <div className="mt-6"><CurvaDia serie={porSector} marcador={actual} alto={200} /></div>
            </CardContent>
          </Card>

          {resultado && (
            <Card>
              <CardHeader><CardTitle>Picos de la simulación</CardTitle><CardDescription>Momento de mayor ocupación en cada parada.</CardDescription></CardHeader>
              <CardContent>
                <ol className="grid gap-x-6 gap-y-2 md:grid-cols-2">
                  {resultado.picos.slice(0, 12).map((p) => (
                    <li key={p.paradaId} className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-tinta">{p.parada}</span>
                      <span className="tabular text-pizarra">{p.hora}, {p.personas} personas <strong style={{ color: colorPct(p.ocupacionPct) }}>{p.ocupacionPct} %</strong></span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function Celda({ valor, texto }) {
  return <div className="bg-white p-4"><div className="display text-2xl font-extrabold tabular text-quito-azul">{valor}</div><div className="text-sm text-pizarra">{texto}</div></div>
}
