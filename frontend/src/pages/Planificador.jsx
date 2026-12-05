// Vista principal para el usuario del Trolebús: dónde subir para ir más cómodo y cuánto tarda hasta El Labrador.
import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { useSearchParams } from 'react-router'
import { Select, RingProgress } from '@mantine/core'
import { LocateFixed, Footprints, Clock3, Users, BusFront, CloudRain, Star } from 'lucide-react'
import { useFavoritas } from '@/lib/preferencias'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { NivelBadge } from '@/components/ui/badge'
import { Slider } from '@/components/ui/slider'
import { CorredorTermometro } from '@/components/CorredorTermometro'
import { hhmm, minutoQuito, INICIO_SERVICIO, FIN_SERVICIO } from '@/lib/modelo'
import { colorPct } from '@/lib/colores'

// De dónde sale el número de personas de la parada recomendada (lo decide MovilidadServiceImpl).
const FUENTE = {
  TIEMPO_REAL: 'Conteo real de los últimos 20 minutos',
  SIMULADO: 'Dato de la simulación de hoy',
  HISTORICO_REAL: 'Promedio de conteos reales a esta hora',
  HISTORICO: 'Estimación del modelo (aún faltan conteos reales a esta hora)',
}
const enServicio = (m) => Math.min(Math.max(m, INICIO_SERVICIO), FIN_SERVICIO)

export default function Planificador() {
  const { paradas, version, avisar, sesion } = useStore()
  const { esFavorita, alternar } = useFavoritas()
  const labrador = paradas.find((p) => p.orden === 1)
  const [params] = useSearchParams()
  const [origenId, setOrigenId] = useState(() => Number(params.get('origen')) || paradas.find((p) => p.nombre === 'Solanda')?.id || paradas[27]?.id)
  const [destinoId, setDestinoId] = useState(labrador?.id)
  const ahora = minutoQuito()
  const [ahoraMismo, setAhoraMismo] = useState(ahora >= INICIO_SERVICIO && ahora <= FIN_SERVICIO)
  const [minuto, setMinuto] = useState(enServicio(ahora >= INICIO_SERVICIO && ahora <= FIN_SERVICIO ? ahora : 7 * 60 + 15))
  const [ubicacion, setUbicacion] = useState(null)
  const [rec, setRec] = useState(null)
  const [corredor, setCorredor] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let vivo = true
    const params = { destinoId, minuto: ahoraMismo ? undefined : minuto, radio: 1300, ...(ubicacion ? { lat: ubicacion.lat, lon: ubicacion.lon } : { origenId }) }
    Promise.all([api.recomendacion(params), api.estado(params.minuto, destinoId)])
      .then(([r, e]) => { if (vivo) { setRec(r); setCorredor(e); setError(null) } })
      .catch((e) => vivo && setError(e.message))
    return () => { vivo = false }
  }, [origenId, destinoId, minuto, ahoraMismo, ubicacion, version])

  const opciones = useMemo(() => paradas.map((p) => ({ value: String(p.id), label: p.nombre })), [paradas])

  const usarUbicacion = () => {
    if (!navigator.geolocation) return avisar('Tu navegador no permite obtener la ubicación', 'error')
    navigator.geolocation.getCurrentPosition(
      (pos) => { setUbicacion({ lat: pos.coords.latitude, lon: pos.coords.longitude }); avisar('Usando tu ubicación actual', 'info') },
      () => avisar('No se pudo obtener tu ubicación; elige una parada cercana', 'error'),
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  const mejor = rec?.mejor
  const fueraDeServicio = mejor?.parada.fuente === 'SIN_SERVICIO'

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="min-w-0">
          <h1 className="max-w-[16ch] text-4xl font-extrabold leading-[1.05] text-quito-azul md:text-5xl">¿A qué parada te conviene ir?</h1>
          <p className="mt-3 max-w-[60ch] text-lg text-pizarra">
            Comparamos las paradas que tienes cerca según cuánta gente está esperando, qué tan lleno llega el trole y cuánto tardas hasta tu destino.
          </p>

          <Card className="mt-6 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Select label="Estoy cerca de" searchable data={opciones} value={ubicacion ? null : String(origenId)} placeholder={ubicacion ? 'Mi ubicación actual' : 'Elige una parada'}
                  onChange={(v) => { if (v) { setUbicacion(null); setOrigenId(Number(v)) } }} size="md" />
                <button onClick={usarUbicacion} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-quito-azul-500 hover:underline">
                  <LocateFixed className="size-4" />{ubicacion ? 'Usando tu ubicación' : 'Usar mi ubicación'}
                </button>
              </div>
              <Select label="Voy a" searchable data={opciones} value={String(destinoId)} onChange={(v) => v && setDestinoId(Number(v))} size="md" />
            </div>
            <div className="mt-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-tinta">Hora de salida</span>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant={ahoraMismo ? 'default' : 'outline'} onClick={() => { setAhoraMismo(true); setMinuto(enServicio(minutoQuito())) }}>Ahora</Button>
                  <span className="display tabular min-w-[4ch] text-2xl font-bold text-quito-azul">{ahoraMismo ? hhmm(minutoQuito()) : hhmm(minuto)}</span>
                </div>
              </div>
              <Slider aria-label="Hora de salida" min={INICIO_SERVICIO} max={FIN_SERVICIO} step={5} value={[minuto]} onValueChange={([v]) => { setAhoraMismo(false); setMinuto(v) }} />
              <div className="mt-1 flex justify-between text-xs text-pizarra"><span>05:30</span><span>Pico mañana</span><span>Mediodía</span><span>Pico tarde</span><span>23:00</span></div>
            </div>
          </Card>

          {error && <p className="mt-6 rounded-xl bg-[#FCDDE3] p-4 text-quito-rojo-600">{error}</p>}

          <AnimatePresence mode="wait">
            {mejor && (
              <motion.div key={mejor.parada.paradaId + rec.hora} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                <div className="mt-6 overflow-hidden rounded-[var(--radius)] bg-quito-azul text-white">
                  <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto]">
                    <div>
                      <p className="text-white/70">{fueraDeServicio ? 'Fuera del horario de servicio' : `Sube en`}</p>
                      <div className="mt-1 flex items-center gap-3">
                        <h2 className="text-4xl font-extrabold md:text-5xl">{mejor.parada.nombre}</h2>
                        <button onClick={async () => avisar((await alternar(mejor.parada.paradaId)) ? `${mejor.parada.nombre} está en tus paradas` : 'Quitada de tus paradas', 'info')}
                          aria-label={esFavorita(mejor.parada.paradaId) ? 'Quitar de mis paradas' : 'Guardar en mis paradas'} title="Guardar en mis paradas" className="rounded-full p-2 hover:bg-white/10">
                          <Star className={`size-6 ${esFavorita(mejor.parada.paradaId) ? 'fill-quito-oro text-quito-oro' : 'text-white/70'}`} />
                        </button>
                      </div>
                      <p className="mt-3 max-w-[62ch] text-white/85">{rec.resumen}</p>
                      {FUENTE[mejor.parada.fuente] && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-white/80"><span className={`size-2 rounded-full ${mejor.parada.fuente === 'TIEMPO_REAL' ? 'bg-[#3BD17F]' : 'bg-quito-oro'}`} />{FUENTE[mejor.parada.fuente]}</p>}
                    </div>
                    {!fueraDeServicio && (
                      <div className="flex items-center gap-4">
                        <RingProgress size={128} thickness={12} roundCaps sections={[{ value: mejor.comodidad, color: mejor.comodidad >= 60 ? '#E7CD54' : mejor.comodidad >= 35 ? '#F07D1A' : '#E4002B' }]}
                          rootColor="rgba(255,255,255,0.15)" label={<div className="text-center"><div className="display text-3xl font-extrabold tabular">{mejor.comodidad}</div><div className="text-xs text-white/70">comodidad</div></div>} />
                      </div>
                    )}
                  </div>
                  {!fueraDeServicio && (
                    <div className="grid grid-cols-2 border-t border-white/15 md:grid-cols-4">
                      <Dato icon={Footprints} valor={`${mejor.minutosCaminata} min`} texto={`${mejor.metrosCaminando} m a pie`} />
                      <Dato icon={Users} valor={mejor.parada.personas} texto={`esperando (${mejor.parada.ocupacionPct} %)`} />
                      <Dato icon={BusFront} valor={`${mejor.parada.cargaUnidadPct} %`} texto="carga del trole al llegar" />
                      <Dato icon={Clock3} valor={`${Math.round(mejor.minutosTotales)} min`} texto={`hasta ${rec.destino}`} />
                    </div>
                  )}
                </div>
                {rec.lluvia && <p className="mt-3 inline-flex items-center gap-2 text-sm text-quito-azul-500"><CloudRain className="size-4" />Open-Meteo reporta lluvia en Quito: el cálculo ya lo considera.</p>}

                <h3 className="mt-8 text-xl font-bold text-tinta">Otras paradas cerca de ti</h3>
                <ul className="mt-3 divide-y divide-linea overflow-hidden rounded-[var(--radius)] border border-linea bg-white">
                  {rec.alternativas.map((o, i) => (
                    <li key={o.parada.paradaId} className="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-4 py-3">
                      <span className="grid size-8 place-items-center rounded-full text-sm font-bold tabular" style={{ background: i === 0 ? '#E7CD54' : '#EEF2F9', color: '#00205B' }}>{i + 1}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2"><span className="font-bold text-tinta">{o.parada.nombre}</span><NivelBadge nivel={o.parada.nivel} pct={o.parada.ocupacionPct} />
                          <button onClick={() => alternar(o.parada.paradaId)} aria-label={esFavorita(o.parada.paradaId) ? `Quitar ${o.parada.nombre} de mis paradas` : `Guardar ${o.parada.nombre} en mis paradas`} className="rounded-full p-1 hover:bg-cielo"><Star className={`size-4 ${esFavorita(o.parada.paradaId) ? 'fill-quito-oro text-quito-oro' : 'text-pizarra/60'}`} /></button>
                        </div>
                        <div className="mt-0.5 text-sm text-pizarra">
                          {o.metrosCaminando < 30 ? 'Estás aquí' : `${o.minutosCaminata} min caminando`}, espera de {o.minutosEspera} min y {Math.round(o.minutosViaje)} min de viaje. El trole llega con {o.parada.cargaUnidadPct} % de carga.
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="display text-xl font-bold tabular text-quito-azul">{Math.round(o.minutosTotales)}′</div>
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-cielo"><div className="h-full rounded-full" style={{ width: `${o.comodidad}%`, background: colorPct(100 - o.comodidad) }} /></div>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-pizarra">El orden pondera el tiempo total y la comodidad: cada punto de ocupación en la parada equivale a 0,12 min y cada punto de carga del trole a 0,08 min.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <aside className="xl:sticky xl:top-6 xl:self-start">
          <Card className="p-4">
            <div className="flex items-baseline justify-between px-1">
              <h3 className="text-lg font-bold text-quito-azul">El corredor ahora</h3>
              <span className="text-xs text-pizarra">{corredor ? `${corredor.hora}, ${corredor.personasEsperando.toLocaleString('es-EC')} personas` : ''}</span>
            </div>
            <p className="px-1 text-xs text-pizarra">Norte arriba, sur abajo. Minutos hasta {corredor?.destino ?? 'el destino'}. Toca una parada para salir desde ella.</p>
            <div className="mt-2">
              <CorredorTermometro paradas={corredor?.paradas} destinoId={corredor?.destinoId} recomendadaId={mejor?.parada.paradaId}
                candidatas={rec?.alternativas.map((o) => o.parada.paradaId)} onElegir={(id) => { setUbicacion(null); setOrigenId(id) }} />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}

function Dato({ icon: Icon, valor, texto }) {
  return (
    <div className="flex items-center gap-3 border-white/15 px-5 py-4 [&:not(:first-child)]:border-l">
      <Icon className="size-5 shrink-0 text-quito-oro" />
      <div><div className="display text-xl font-bold tabular">{valor}</div><div className="text-xs text-white/70">{texto}</div></div>
    </div>
  )
}
