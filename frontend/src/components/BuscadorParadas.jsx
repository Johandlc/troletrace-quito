// Buscador rápido de paradas (⌘K / Ctrl+K): escribe un nombre y decide qué hacer con la parada.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Modal } from '@mantine/core'
import { Search, Navigation, Box, Star, CornerDownLeft } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { NivelBadge } from '@/components/ui/badge'
import { useFavoritas } from '@/lib/preferencias'

const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function BuscadorParadas({ abierto, onCerrar }) {
  const { paradas, sesion } = useStore()
  const nav = useNavigate()
  const { esFavorita, alternar } = useFavoritas()
  const [q, setQ] = useState('')
  const [activo, setActivo] = useState(0)
  const [estado, setEstado] = useState(null)
  const input = useRef(null)

  useEffect(() => {
    if (!abierto) return
    setQ(''); setActivo(0)
    api.estado().then(setEstado).catch(() => {})
  }, [abierto])

  const porId = useMemo(() => new Map((estado?.paradas ?? []).map((p) => [p.paradaId, p])), [estado])
  const resultados = useMemo(() => {
    const t = normalizar(q.trim())
    const lista = [...paradas].sort((a, b) => Number(esFavorita(b.id)) - Number(esFavorita(a.id)) || a.orden - b.orden)
    return (t ? lista.filter((p) => normalizar(`${p.nombre} ${p.codigo} ${p.sector ?? ''} ${p.conexiones ?? ''}`).includes(t)) : lista).slice(0, 8)
  }, [q, paradas, esFavorita])

  const ir = (p, destino = 'planificar') => {
    onCerrar()
    nav(destino === 'planificar' ? `/planificar?origen=${p.id}` : `/corredor-3d?parada=${p.id}`)
  }
  const teclas = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActivo((a) => Math.min(resultados.length - 1, a + 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((a) => Math.max(0, a - 1)) }
    if (e.key === 'Enter' && resultados[activo]) ir(resultados[activo])
  }

  return (
    <Modal opened={abierto} onClose={onCerrar} withCloseButton={false} padding={0} radius="lg" size="lg" yOffset="12vh" initialFocus={input} title={null}
      overlayProps={{ backgroundOpacity: 0.45, blur: 3 }}>
      <div className="flex items-center gap-3 border-b border-linea px-4">
        <Search className="size-5 text-pizarra" />
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setActivo(0) }} onKeyDown={teclas} placeholder="Busca una parada: Solanda, La Y, El Ejido…"
          aria-label="Buscar parada" className="h-14 flex-1 bg-transparent text-lg text-tinta outline-none placeholder:text-pizarra/70" />
        <kbd className="hidden rounded-md border border-linea px-1.5 py-0.5 text-xs text-pizarra sm:block">Esc</kbd>
      </div>
      <ul className="max-h-[55vh] overflow-y-auto p-2" role="listbox">
        {resultados.map((p, i) => {
          const e = porId.get(p.id)
          const fav = esFavorita(p.id)
          return (
            <li key={p.id} role="option" aria-selected={i === activo} onMouseEnter={() => setActivo(i)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${i === activo ? 'bg-cielo/70' : ''}`}>
              <button onClick={() => alternar(p.id)} aria-label={fav ? 'Quitar de favoritas' : 'Agregar a favoritas'} className="rounded-full p-1 hover:bg-white">
                <Star className={`size-4 ${fav ? 'fill-quito-oro text-quito-oro' : 'text-pizarra'}`} />
              </button>
              <button onClick={() => ir(p)} className="min-w-0 flex-1 text-left">
                <span className="block truncate font-semibold text-tinta">{p.nombre}</span>
                <span className="block truncate text-xs text-pizarra">{p.codigo}{p.conexiones ? ` · ${p.conexiones}` : ''}</span>
              </button>
              {e && <NivelBadge nivel={e.nivel} pct={e.ocupacionPct} />}
              <div className="flex gap-1">
                <button onClick={() => ir(p)} title="Planificar desde aquí" aria-label={`Planificar desde ${p.nombre}`} className="rounded-lg p-2 text-quito-azul hover:bg-white"><Navigation className="size-4" /></button>
                <button onClick={() => ir(p, '3d')} title="Ver en 3D" aria-label={`Ver ${p.nombre} en 3D`} className="rounded-lg p-2 text-quito-azul hover:bg-white"><Box className="size-4" /></button>
              </div>
            </li>
          )
        })}
        {!resultados.length && <li className="px-3 py-6 text-center text-pizarra">No hay paradas con “{q}”. Prueba con otro nombre o sector.</li>}
      </ul>
      <div className="flex items-center gap-4 border-t border-linea px-4 py-2.5 text-xs text-pizarra">
        <span className="inline-flex items-center gap-1"><CornerDownLeft className="size-3.5" />planificar desde la parada</span>
        <span className="inline-flex items-center gap-1"><Star className="size-3.5" />guardar en favoritas</span>
      </div>
    </Modal>
  )
}
