// Avisos de parada holgada: "avísame cuando Solanda baje del 40 %, entre 06:30 y 08:30".
// Se guardan en PostgreSQL (tabla aviso). Mientras la app esté abierta o instalada, VigilanteAvisos revisa
// el corredor cada vez que llegan datos nuevos y muestra una notificación del sistema.
import { useEffect, useRef, useState } from 'react'
import { Modal, Slider, Switch } from '@mantine/core'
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

/** Formulario para crear o editar un aviso de una parada. */
export function AvisoModal({ abierto, onCerrar, parada, aviso }) {
  const { guardarAviso, avisar } = useStore()
  const [umbral, setUmbral] = useState(40)
  const [conFranja, setConFranja] = useState(true)
  const [desde, setDesde] = useState('06:30')
  const [hasta, setHasta] = useState('08:30')
  useEffect(() => {
    if (!abierto) return
    setUmbral(aviso?.umbralPct ?? 40)
    setConFranja(aviso ? !!aviso.horaDesde : true)
    setDesde(aviso?.horaDesde ?? '06:30'); setHasta(aviso?.horaHasta ?? '08:30')
  }, [abierto, aviso])
  const guardar = async () => {
    const permiso = await pedirPermiso()
    const ok = await guardarAviso({ id: aviso?.id, paradaId: parada.id, umbralPct: umbral, horaDesde: conFranja ? desde : '', horaHasta: conFranja ? hasta : '', activo: true })
    if (!ok) return
    avisar(permiso === 'granted' ? `Te avisaremos cuando ${parada.nombre} esté holgada` : `Aviso guardado. Permite las notificaciones del navegador para recibirlo aunque estés en otra pestaña.`, 'info')
    onCerrar()
  }
  return (
    <Modal opened={abierto} onClose={onCerrar} centered radius="lg" title={<span className="text-lg font-bold text-quito-azul">Avisarme de {parada?.nombre}</span>}>
      <p className="text-sm text-pizarra">Te mandamos una notificación cuando la parada tenga menos gente que el límite que elijas.</p>
      <div className="mt-5">
        <div className="mb-2 flex justify-between text-sm font-semibold text-tinta"><span>Avisarme por debajo de</span><span className="tabular text-quito-azul">{umbral} % de ocupación</span></div>
        <Slider value={umbral} onChange={setUmbral} min={10} max={90} step={5} label={(v) => `${v} %`} marks={[{ value: 40, label: 'Holgada' }, { value: 70, label: 'Llena' }]} />
      </div>
      <div className="mt-9">
        <Switch checked={conFranja} onChange={(e) => setConFranja(e.currentTarget.checked)} label="Sólo en un horario" />
        {conFranja && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold text-tinta">Desde<input type="time" value={desde} onChange={(e) => setDesde(e.target.value)} className="mt-1 block w-full rounded-lg border border-linea bg-transparent px-3 py-2" /></label>
            <label className="text-sm font-semibold text-tinta">Hasta<input type="time" value={hasta} onChange={(e) => setHasta(e.target.value)} className="mt-1 block w-full rounded-lg border border-linea bg-transparent px-3 py-2" /></label>
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onCerrar}>Cancelar</Button>
        <Button onClick={guardar} disabled={conFranja && desde >= hasta}><Bell />Guardar aviso</Button>
      </div>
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
