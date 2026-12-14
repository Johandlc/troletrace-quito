// Abordaje (sólo ADMIN): la operación transaccional del negocio, desde el front.
// Una unidad llega a una parada: bajan unos, suben otros y quedan algunos esperando. El backend lo guarda en UNA
// transacción JDBC (unidad + afluencia + abordaje + alerta): si algo falla, no queda nada a medias (409).
// Formulario reactivo con React Hook Form + Zod: select dependiente (las paradas de la ruta de la unidad) y
// validaciones cruzadas (no bajan más de los que van, no se pasa de la capacidad).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { NumberInput, SegmentedControl, Select } from '@mantine/core'
import { AlertCircle, ArrowDown, ArrowUp, Bus, CheckCircle2, Loader2 } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { paradasDeRuta } from '@/components/FormularioRegistro'
import { erroresDelServidor } from '@/lib/formularios'

const n = (v) => (v ?? 0).toLocaleString('es-EC')
const usd = (v) => `USD ${Number(v ?? 0).toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const entero = (msg) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number({ error: 'Obligatorio' }).int('Entero').min(0, 'No puede ser negativo').max(msg.max, msg.texto))

function esquema(unidades, paradas) {
  return z.object({
    unidadId: z.string({ error: 'Elige la unidad' }).min(1, 'Elige la unidad'),
    paradaId: z.string({ error: 'Elige la parada' }).min(1, 'Elige la parada'),
    bajan: entero({ max: 300, texto: 'Máximo 300' }),
    suben: entero({ max: 300, texto: 'Máximo 300' }),
    quedanEsperando: entero({ max: 5000, texto: 'Máximo 5 000' }),
    sentido: z.enum(['SN', 'NS']),
  }).superRefine((d, ctx) => {
    const u = unidades.find((x) => String(x.id) === d.unidadId)
    const p = paradas.find((x) => String(x.id) === d.paradaId)
    if (d.suben + d.bajan === 0) ctx.addIssue({ code: 'custom', path: ['suben'], message: 'Registra al menos una persona que suba o baje' })
    if (u && d.bajan > u.ocupacion) ctx.addIssue({ code: 'custom', path: ['bajan'], message: `En la unidad van ${u.ocupacion}: no pueden bajar más` })
    if (u && u.ocupacion - d.bajan + d.suben > u.capacidad) ctx.addIssue({ code: 'custom', path: ['suben'], message: `Sólo caben ${u.capacidad - u.ocupacion + d.bajan} más` })
    if (p && d.quedanEsperando > p.capacidad * 2) ctx.addIssue({ code: 'custom', path: ['quedanEsperando'], message: `Más del doble de la capacidad de ${p.nombre}` })
  })
}

export default function Abordaje() {
  const { paradas, rutas, avisar, refrescar, version } = useStore()
  const [unidades, setUnidades] = useState([])
  const [lista, setLista] = useState(null)
  const [pagina, setPagina] = useState(0)
  const [ultimo, setUltimo] = useState(null)
  const [errorGeneral, setErrorGeneral] = useState(null)

  const cargarUnidades = useCallback(() => api.listar('unidades').then(setUnidades).catch((e) => setErrorGeneral(e.message)), [])
  const cargarLista = useCallback(() => api.abordajes(undefined, pagina, 8).then(setLista).catch(() => setLista({ contenido: [], total: 0, pagina: 0, tamano: 8 })), [pagina])
  useEffect(() => { cargarUnidades() }, [cargarUnidades, version])
  useEffect(() => { cargarLista() }, [cargarLista, version])

  const resolver = useMemo(() => zodResolver(esquema(unidades, paradas)), [unidades, paradas])
  const { control, handleSubmit, watch, setValue, setError, reset, formState: { errors, isValid, isSubmitting } } = useForm({
    resolver, mode: 'onChange', defaultValues: { unidadId: '', paradaId: '', bajan: 0, suben: 0, quedanEsperando: 0, sentido: 'SN' },
  })
  const v = watch()
  const unidad = unidades.find((u) => String(u.id) === v.unidadId)
  const ruta = rutas.find((r) => r.id === unidad?.rutaId)
  const opcionesParada = useMemo(() => paradasDeRuta(ruta, paradas).map((p) => ({ value: String(p.id), label: `${p.codigo} · ${p.nombre}` })), [ruta, paradas])

  // select dependiente: al cambiar de unidad, la parada debe ser de su ruta
  useEffect(() => {
    if (v.paradaId && !opcionesParada.some((o) => o.value === v.paradaId)) setValue('paradaId', '', { shouldValidate: true })
  }, [opcionesParada]) // eslint-disable-line react-hooks/exhaustive-deps

  const despues = unidad ? unidad.ocupacion - (Number(v.bajan) || 0) + (Number(v.suben) || 0) : null
  const cobro = (Number(v.suben) || 0) * (ruta?.tarifa ?? 0.35)

  const registrar = async (d) => {
    setErrorGeneral(null)
    try {
      const r = await api.registrarAbordaje({ ...d, unidadId: Number(d.unidadId), paradaId: Number(d.paradaId) })
      setUltimo(r)
      avisar(`Abordaje registrado: ${r.unidad} en ${r.parada}`)
      reset({ ...d, bajan: 0, suben: 0, quedanEsperando: 0 })
      await cargarUnidades(); setPagina(0); cargarLista(); refrescar?.()
    } catch (e) {
      if (!erroresDelServidor(e, setError, { hayMovimiento: 'suben' })) setErrorGeneral(e.message)
    }
  }

  const opcionesUnidad = unidades.map((u) => ({
    value: String(u.id), disabled: u.estado !== 'OPERATIVA',
    label: `${u.codigo} · ${rutas.find((r) => r.id === u.rutaId)?.codigo ?? 'sin ruta'} · ${u.ocupacion}/${u.capacidad}${u.estado !== 'OPERATIVA' ? ' (' + u.estado.toLowerCase().replace('_', ' ') + ')' : ''}`,
  }))
  const totalPaginas = lista ? Math.max(1, Math.ceil(lista.total / lista.tamano)) : 1

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <h1 className="text-4xl font-extrabold text-quito-azul">Abordaje de unidades</h1>
      <p className="mt-2 max-w-[70ch] text-pizarra">Registra el paso de una unidad por una parada. Se guarda todo junto o nada: la ocupación de la unidad, la afluencia de la parada, el pasaje cobrado y, si la parada quedó llena, una alerta.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <form onSubmit={handleSubmit(registrar)} noValidate className="flex flex-col gap-4">
            <Controller name="unidadId" control={control} render={({ field }) => (
              <Select label="Unidad" withAsterisk searchable data={opcionesUnidad} value={field.value || null} onChange={(x) => field.onChange(x ?? '')} onBlur={field.onBlur}
                description="Código · ruta · ocupación actual" error={errors.unidadId?.message} leftSection={<Bus className="size-4" />} />
            )} />
            <Controller name="paradaId" control={control} render={({ field }) => (
              <Select label="Parada" withAsterisk searchable data={opcionesParada} value={field.value || null} onChange={(x) => field.onChange(x ?? '')} onBlur={field.onBlur}
                disabled={!unidad} description={ruta ? `Paradas del circuito ${ruta.codigo} (${ruta.nombre})` : 'Elige primero la unidad'} error={errors.paradaId?.message} />
            )} />
            <div className="grid grid-cols-3 gap-3">
              {[['bajan', 'Bajan', ArrowDown], ['suben', 'Suben', ArrowUp], ['quedanEsperando', 'Quedan esperando', null]].map(([f, t, Icon]) => (
                <Controller key={f} name={f} control={control} render={({ field }) => (
                  <NumberInput label={t} withAsterisk min={0} allowDecimal={false} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
                    leftSection={Icon ? <Icon className="size-4" /> : null} error={errors[f]?.message} />
                )} />
              ))}
            </div>
            <Controller name="sentido" control={control} render={({ field }) => (
              <div>
                <p className="text-sm font-medium text-tinta">Sentido</p>
                <SegmentedControl className="mt-1" fullWidth value={field.value} onChange={field.onChange} data={[{ value: 'SN', label: 'Hacia el norte' }, { value: 'NS', label: 'Hacia el sur' }]} />
              </div>
            )} />

            {unidad && (
              <div className="rounded-xl bg-cielo/50 p-3 text-sm">
                <div className="flex justify-between"><span className="text-pizarra">Ocupación</span><span className="tabular-nums font-semibold">{unidad.ocupacion} → {despues} de {unidad.capacidad}</span></div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white">
                  <div className={`h-full ${despues > unidad.capacidad ? 'bg-quito-rojo' : 'bg-quito-azul'}`} style={{ width: `${Math.min(100, Math.max(0, (despues / unidad.capacidad) * 100))}%` }} />
                </div>
                <div className="mt-2 flex justify-between"><span className="text-pizarra">Pasaje cobrado ({usd(ruta?.tarifa ?? 0.35)} c/u)</span><span className="tabular-nums font-semibold">{usd(cobro)}</span></div>
              </div>
            )}

            {errorGeneral && <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-quito-rojo-600"><AlertCircle className="mt-0.5 size-4 shrink-0" />{errorGeneral}</p>}
            <Button type="submit" size="lg" disabled={!isValid || isSubmitting}>{isSubmitting ? <><Loader2 className="animate-spin" />Guardando…</> : 'Registrar abordaje'}</Button>
            {ultimo && (
              <p className="flex items-start gap-2 text-sm text-emerald-800"><CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                Abordaje #{ultimo.id}: {ultimo.unidad} en {ultimo.parada}, ocupación {ultimo.ocupacionAntes} → {ultimo.ocupacionDespues}, cobrado {usd(ultimo.tarifaCobrada)}{ultimo.alertaAbierta ? ' · se abrió una alerta' : ''}.</p>
            )}
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="font-bold text-tinta">Últimos abordajes</h2>
          <p className="text-xs text-pizarra">Paginados en el servidor ({n(lista?.total)} en total).</p>
          {lista && lista.contenido.length === 0 ? <p className="mt-4 text-sm text-pizarra">Todavía no hay abordajes. Registra el primero con el formulario.</p> : (
            <div className="scroll-fino mt-3 overflow-x-auto">
              <table className="w-full min-w-[460px] text-sm">
                <thead className="text-left text-xs text-pizarra"><tr><th className="py-2 pr-2">#</th><th className="py-2 pr-2">Unidad</th><th className="py-2 pr-2">Parada</th><th className="py-2 pr-2 text-right">−/+</th><th className="py-2 pr-2 text-right">Ocupación</th><th className="py-2 text-right">Cobrado</th></tr></thead>
                <tbody>
                  {lista?.contenido.map((a) => (
                    <tr key={a.id} className="border-t border-linea/70">
                      <td className="py-1.5 pr-2 tabular-nums text-pizarra">{a.id}</td>
                      <td className="py-1.5 pr-2 font-mono text-xs">{a.unidad}</td>
                      <td className="py-1.5 pr-2">{a.parada}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">−{a.bajan} / +{a.suben}</td>
                      <td className="py-1.5 pr-2 text-right tabular-nums">{a.ocupacionDespues}/{a.capacidadUnidad}</td>
                      <td className="py-1.5 text-right tabular-nums">{usd(a.tarifaCobrada)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3 flex items-center justify-between text-xs text-pizarra">
            <span>Página {pagina + 1} de {totalPaginas}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)}>Anterior</Button>
              <Button size="sm" variant="outline" disabled={pagina + 1 >= totalPaginas} onClick={() => setPagina((p) => p + 1)}>Siguiente</Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
