// Conteo en campo (sólo ADMIN): registrar cuántas personas esperan en una parada, con un toque, desde el celular.
// Cada conteo se guarda como afluencia con fuente MANUAL y alimenta el planificador y los tableros de inmediato.
import { useEffect, useMemo, useState } from 'react'
import { Select } from '@mantine/core'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion, AnimatePresence } from 'motion/react'
import { Minus, Plus, LocateFixed, Save, RotateCcw, History } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NivelBadge } from '@/components/ui/badge'
import { metros, nivelDe } from '@/lib/modelo'

const CLAVE = 'troletrace.conteo.parada'

export default function Conteo() {
  const { paradas, avisar, refrescar } = useStore()
  // formulario reactivo: React Hook Form + Zod (personas ≤ doble de la capacidad de la parada elegida)
  const resolver = useMemo(() => zodResolver(z.object({
    paradaId: z.number({ error: 'Elige la parada' }),
    sentido: z.enum(['SN', 'NS']),
    personas: z.number().int().min(0, 'No puede ser negativo'),
  }).superRefine((d, ctx) => {
    const p = paradas.find((x) => x.id === d.paradaId)
    if (p && d.personas > p.capacidad * 2) ctx.addIssue({ code: 'custom', path: ['personas'], message: `Más del doble de la capacidad de ${p.nombre} (${p.capacidad})` })
  })), [paradas])
  const { setValue, watch, handleSubmit, formState: { errors, isValid, isSubmitting: guardando } } = useForm({
    resolver, mode: 'onChange', defaultValues: { paradaId: Number(localStorage.getItem(CLAVE)) || paradas[0]?.id, personas: 0, sentido: 'SN' },
  })
  const { paradaId, personas, sentido } = watch()
  const setParadaId = (v) => setValue('paradaId', v, { shouldValidate: true })
  const setSentido = (v) => setValue('sentido', v, { shouldValidate: true })
  const setPersonas = (f) => setValue('personas', typeof f === 'function' ? f(personas) : f, { shouldValidate: true })
  const [historial, setHistorial] = useState([])
  const parada = paradas.find((p) => p.id === paradaId)
  const pct = parada ? Math.round((personas / parada.capacidad) * 100) : 0
  const opciones = useMemo(() => paradas.map((p) => ({ value: String(p.id), label: `${p.nombre} (${p.codigo})` })), [paradas])

  useEffect(() => { if (paradaId) localStorage.setItem(CLAVE, String(paradaId)) }, [paradaId])

  const cercana = () => {
    if (!navigator.geolocation) return avisar('Tu navegador no permite obtener la ubicación', 'error')
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude: la, longitude: lo } = pos.coords
      const p = [...paradas].sort((a, b) => metros(la, lo, a.latitud, a.longitud) - metros(la, lo, b.latitud, b.longitud))[0]
      setParadaId(p.id); avisar(`Parada más cercana: ${p.nombre} (${Math.round(metros(la, lo, p.latitud, p.longitud))} m)`, 'info')
    }, () => avisar('No se pudo obtener tu ubicación', 'error'), { enableHighAccuracy: true, timeout: 8000 })
  }

  const guardar = async () => {
    if (!parada) return
    try {
      const r = await api.crear('afluencias', { paradaId, personasEspera: personas, sentido, fuente: 'MANUAL', registradoEn: Date.now() })
      setHistorial((h) => [{ id: r?.id ?? Date.now(), parada: parada.nombre, personas, pct, hora: new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' }) }, ...h].slice(0, 12))
      avisar(`Conteo guardado: ${personas} personas en ${parada.nombre}`)
      refrescar()
    } catch (e) { avisar(e.message, 'error') }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 lg:px-10">
      <h1 className="text-4xl font-extrabold text-quito-azul">Conteo en campo</h1>
      <p className="mt-2 max-w-[60ch] text-pizarra">Cuenta cuántas personas esperan en el andén y guarda el conteo. Se registra como dato real (fuente MANUAL) y el planificador lo usa enseguida.</p>

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-end gap-3">
          <Select className="min-w-[240px] flex-1" label="Parada" searchable data={opciones} value={paradaId ? String(paradaId) : null} onChange={(v) => v && setParadaId(Number(v))} size="md" />
          <Button variant="outline" onClick={cercana}><LocateFixed />La más cercana</Button>
        </div>
        <div className="mt-4 flex gap-2" role="group" aria-label="Sentido">
          {[['SN', 'Hacia el norte'], ['NS', 'Hacia el sur']].map(([k, t]) => (
            <button key={k} onClick={() => setSentido(k)} aria-pressed={sentido === k} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${sentido === k ? 'border-quito-azul bg-quito-azul text-white' : 'border-linea text-pizarra hover:bg-cielo/50'}`}>{t}</button>
          ))}
        </div>

        {/* contador grande, pensado para el pulgar */}
        <div className="mt-6 grid grid-cols-[auto_1fr_auto] items-center gap-4">
          <button onClick={() => setPersonas((n) => Math.max(0, n - 1))} aria-label="Restar una persona" className="grid size-20 place-items-center rounded-3xl bg-cielo text-quito-azul active:scale-95"><Minus className="size-8" /></button>
          <div className="text-center">
            <AnimatePresence mode="popLayout">
              <motion.div key={personas} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.14 }}
                className="display text-7xl font-extrabold tabular text-quito-azul">{personas}</motion.div>
            </AnimatePresence>
            <p className="text-sm text-pizarra">personas esperando</p>
            {parada && <NivelBadge className="mt-2" nivel={nivelDe(pct)} pct={pct} />}
          </div>
          <button onClick={() => setPersonas((n) => n + 1)} aria-label="Sumar una persona" className="grid size-20 place-items-center rounded-3xl bg-quito-rojo text-white active:scale-95"><Plus className="size-8" /></button>
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {[5, 10, 25].map((n) => <button key={n} onClick={() => setPersonas((x) => x + n)} className="rounded-full border border-linea px-4 py-1.5 font-semibold text-tinta hover:bg-cielo/50">+{n}</button>)}
          <button onClick={() => setPersonas(0)} className="inline-flex items-center gap-1 rounded-full border border-linea px-4 py-1.5 font-semibold text-pizarra hover:bg-cielo/50"><RotateCcw className="size-4" />Reiniciar</button>
        </div>
        {errors.personas && <p role="alert" className="mt-3 text-center text-sm text-quito-rojo-600">{errors.personas.message}</p>}
        <Button size="lg" variant="rojo" className="mt-6 w-full" onClick={handleSubmit(guardar)} disabled={guardando || !parada || !isValid}><Save />{guardando ? 'Guardando…' : `Guardar conteo en ${parada?.nombre ?? ''}`}</Button>
      </Card>

      {!!historial.length && (
        <Card className="mt-6 p-5">
          <h2 className="flex items-center gap-2 font-bold text-tinta"><History className="size-4" />Conteos de esta sesión</h2>
          <ul className="mt-3 divide-y divide-linea">
            {historial.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span><span className="tabular text-pizarra">{h.hora}</span> · <strong className="text-tinta">{h.parada}</strong></span>
                <span className="flex items-center gap-2"><span className="tabular font-semibold">{h.personas}</span><NivelBadge nivel={nivelDe(h.pct)} pct={h.pct} /></span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
