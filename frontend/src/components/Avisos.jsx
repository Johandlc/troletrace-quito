// Avisos de parada holgada: "avísame cuando Solanda baje del 40 %, entre 06:30 y 08:30".
// Se guardan en PostgreSQL (tabla aviso). Mientras la app esté abierta o instalada, VigilanteAvisos revisa
// el corredor cada vez que llegan datos nuevos y muestra una notificación del sistema.
import { useEffect, useRef, useState } from 'react'
import { Modal, Slider, Switch } from '@mantine/core'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Bell, BellRing, Trash2 } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { hhmm, minutoQuito } from '@/lib/modelo'

const REPETIR_MIN = 30

async function pedirPermiso() {
  if (!('Notification' in window)) return 'no-soportado'
  if (Notification.permission === 'default') return Notification.requestPermission()
  return Notification.permission
}

async function notificar(titulo, cuerpo) {
  if ('Notification' in window && Notification.permission === 'granted') {
    const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => null)
    if (reg) return reg.showNotification(titulo, { body: cuerpo, icon: '/icono-192.png', badge: '/icono-192.png', tag: titulo })
    return new Notification(titulo, { body: cuerpo, icon: '/icono-192.png' })
  }
  return null
}

/** Formulario reactivo (React Hook Form + Zod) para crear o editar un aviso de una parada. */
const esquemaAviso = z.object({
  umbral: z.number().int().min(10, 'Mínimo 10 %').max(90, 'Máximo 90 %'),
  conFranja: z.boolean(),
  desde: z.string(),
  hasta: z.string(),
}).superRefine((d, ctx) => {
  if (!d.conFranja) return
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/
  if (!hora.test(d.desde)) ctx.addIssue({ code: 'custom', path: ['desde'], message: 'Hora inválida' })
  if (!hora.test(d.hasta)) ctx.addIssue({ code: 'custom', path: ['hasta'], message: 'Hora inválida' })
  else if (d.hasta <= d.desde) ctx.addIssue({ code: 'custom', path: ['hasta'], message: 'Debe ser después de "desde"' }) // validación cruzada
})

export function AvisoModal({ abierto, onCerrar, parada, aviso }) {
  const { guardarAviso, avisar } = useStore()
  const { control, handleSubmit, reset, watch, formState: { errors, isValid, isSubmitting } } = useForm({
    resolver: zodResolver(esquemaAviso), mode: 'onChange', defaultValues: { umbral: 40, conFranja: true, desde: '06:30', hasta: '08:30' },
  })
  useEffect(() => {
    if (abierto) reset({ umbral: aviso?.umbralPct ?? 40, conFranja: aviso ? !!aviso.horaDesde : true, desde: aviso?.horaDesde ?? '06:30', hasta: aviso?.horaHasta ?? '08:30' })
  }, [abierto, aviso, reset])
  const conFranja = watch('conFranja')
  const umbral = watch('umbral')
  const guardar = async (d) => {
    const permiso = await pedirPermiso()
    const ok = await guardarAviso({ id: aviso?.id, paradaId: parada.id, umbralPct: d.umbral, horaDesde: d.conFranja ? d.desde : '', horaHasta: d.conFranja ? d.hasta : '', activo: true })
    if (!ok) return
    avisar(permiso === 'granted' ? `Te avisaremos cuando ${parada.nombre} esté holgada` : `Aviso guardado. Permite las notificaciones del navegador para recibirlo aunque estés en otra pestaña.`, 'info')
    onCerrar()
  }
  const campoHora = (nombre, etiqueta) => (
    <Controller name={nombre} control={control} render={({ field }) => (
      <label className="text-sm font-semibold text-tinta">{etiqueta}
        <input type="time" {...field} aria-invalid={!!errors[nombre]} className={`mt-1 block w-full rounded-lg border bg-transparent px-3 py-2 ${errors[nombre] ? 'border-quito-rojo' : 'border-linea'}`} />
        {errors[nombre] && <span className="mt-1 block text-xs font-normal text-quito-rojo-600">{errors[nombre].message}</span>}
      </label>
    )} />
  )
  return (
    <Modal opened={abierto} onClose={onCerrar} centered radius="lg" title={<span className="text-lg font-bold text-quito-azul">Avisarme de {parada?.nombre}</span>}>
      <form onSubmit={handleSubmit(guardar)} noValidate>
        <p className="text-sm text-pizarra">Te mandamos una notificación cuando la parada tenga menos gente que el límite que elijas.</p>
        <div className="mt-5">
          <div className="mb-2 flex justify-between text-sm font-semibold text-tinta"><span>Avisarme por debajo de</span><span className="tabular text-quito-azul">{umbral} % de ocupación</span></div>
          <Controller name="umbral" control={control} render={({ field }) => (
            <Slider value={field.value} onChange={field.onChange} min={10} max={90} step={5} label={(v) => `${v} %`} marks={[{ value: 40, label: 'Holgada' }, { value: 70, label: 'Llena' }]} />
          )} />
        </div>
        <div className="mt-9">
          <Controller name="conFranja" control={control} render={({ field }) => (
            <Switch checked={field.value} onChange={(e) => field.onChange(e.currentTarget.checked)} label="Sólo en un horario" />
          )} />
          {conFranja && <div className="mt-3 grid grid-cols-2 gap-3">{campoHora('desde', 'Desde')}{campoHora('hasta', 'Hasta')}</div>}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
          <Button type="submit" disabled={!isValid || isSubmitting}><Bell />Guardar aviso</Button>
        </div>
      </form>
    </Modal>
  )
}

/** Lista de avisos de la cuenta con interruptor y borrar. */
export function MisAvisos() {
  const { avisos, paradas, guardarAviso, eliminarAviso } = useStore()
  const [editando, setEditando] = useState(null)
  if (!avisos.length) return null
  return (
    <div className="mt-6">
      <h3 className="flex items-center gap-2 font-bold text-tinta"><BellRing className="size-4 text-quito-rojo" />Tus avisos</h3>
      <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-[var(--radius)] border border-linea bg-white">
        {avisos.map((a) => {
          const p = paradas.find((x) => x.id === a.paradaId)
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <button onClick={() => setEditando({ a, p })} className="min-w-0 flex-1 text-left">
                <span className="block font-semibold text-tinta">{p?.nombre ?? `Parada ${a.paradaId}`}</span>
                <span className="block text-sm text-pizarra">Menos de {a.umbralPct} % de ocupación{a.horaDesde ? `, de ${a.horaDesde} a ${a.horaHasta}` : ', todo el día'}</span>
              </button>
              <Switch checked={a.activo} onChange={(e) => guardarAviso({ id: a.id, activo: e.currentTarget.checked })} aria-label="Aviso activo" />
              <button onClick={() => eliminarAviso(a.id)} aria-label={`Borrar el aviso de ${p?.nombre}`} className="rounded-lg p-2 text-pizarra hover:bg-cielo hover:text-quito-rojo"><Trash2 className="size-4" /></button>
            </li>
          )
        })}
      </ul>
      <AvisoModal abierto={!!editando} onCerrar={() => setEditando(null)} parada={editando?.p} aviso={editando?.a} />
    </div>
  )
}

/** Revisa los avisos activos cada vez que llegan datos (y cada minuto) y notifica los que se cumplen. */
export function VigilanteAvisos() {
  const { avisos, version, marcarAvisoEnviado, avisar, paradas } = useStore()
  const [tick, setTick] = useState(0)
  const enCurso = useRef(false)
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 60_000); return () => clearInterval(t) }, [])
  useEffect(() => {
    const activos = avisos.filter((a) => a.activo)
    if (!activos.length || enCurso.current) return
    const ahora = hhmm(minutoQuito())
    const enFranja = activos.filter((a) => !a.horaDesde || (ahora >= a.horaDesde && ahora <= a.horaHasta))
      .filter((a) => !a.ultimoEnvio || Date.now() - a.ultimoEnvio > REPETIR_MIN * 60_000)
    if (!enFranja.length) return
    enCurso.current = true
    api.estado().then(async (e) => {
      for (const a of enFranja) {
        const p = e.paradas.find((x) => x.paradaId === a.paradaId)
        if (!p || p.fuente === 'SIN_SERVICIO' || p.ocupacionPct > a.umbralPct) continue
        const nombre = paradas.find((x) => x.id === a.paradaId)?.nombre ?? p.nombre
        const texto = `${p.personas} personas esperando (${p.ocupacionPct} %). Espera de ${p.minutosEspera} min.`
        const n = await notificar(`${nombre} está holgada`, texto)
        if (!n) avisar(`${nombre} está holgada: ${texto}`, 'info')
        await marcarAvisoEnviado(a.id)
      }
    }).catch(() => {}).finally(() => { enCurso.current = false })
  }, [avisos, version, tick, marcarAvisoEnviado, avisar, paradas])
  return null
}
