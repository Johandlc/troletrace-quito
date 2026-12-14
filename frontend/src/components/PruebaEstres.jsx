// Prueba de estrés con datos válidos: el navegador envía 2 000, 5 000 o 10 000 lecturas de afluencia,
// una por petición y varias a la vez, por la API REST real. Las lecturas salen de un modelo de demanda
// calibrado con cifras oficiales (lib/estres.js) y cumplen todas las reglas, así que quedan en PostgreSQL
// como datos válidos (fuente MODELO). Al final se compara lo que vio el navegador con lo que hay en la base.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SegmentedControl } from '@mantine/core'
import { CheckCircle2, Gauge, Loader2, Play, RefreshCw, ShieldCheck, Square, Trash2, XCircle } from 'lucide-react'
import { api } from '@/api'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CANTIDADES_ESTRES, CONCURRENCIAS, MOTIVOS_ESTRES, REFERENCIA, REGLAS, ejecutarEstres, generarLecturas, resumenLecturas } from '@/lib/estres'

const n = (v) => (v ?? 0).toLocaleString('es-EC')
const ms = (v) => (v == null ? '—' : `${v.toLocaleString('es-EC', { maximumFractionDigits: v < 10 ? 1 : 0 })} ms`)
const ESTADOS = {
  EN_PROCESO: { texto: 'En curso', clase: 'bg-quito-azul-500/10 text-quito-azul' },
  COMPLETADA: { texto: 'Todo verificado', clase: 'bg-emerald-100 text-emerald-800' },
  CON_ERRORES: { texto: 'Incompleta', clase: 'bg-amber-100 text-amber-900' },
  FALLIDA: { texto: 'Falló', clase: 'bg-red-100 text-red-800' },
}
const Estado = ({ estado }) => {
  const e = ESTADOS[estado] ?? { texto: estado, clase: 'bg-cielo text-tinta' }
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${e.clase}`}>{e.texto}</span>
}

function Dato({ valor, etiqueta, tono = 'text-tinta' }) {
  return (
    <div className="rounded-xl bg-cielo/50 px-3 py-2.5">
      <p className={`text-xl font-extrabold tabular-nums ${tono}`}>{valor}</p>
      <p className="text-xs text-pizarra">{etiqueta}</p>
    </div>
  )
}

/** Barras por hora de los ingresos de la muestra: muestra que la demanda tiene la forma del día real. */
function CurvaHoras({ porHora }) {
  const max = Math.max(1, ...porHora)
  return (
    <figure>
      <div className="flex h-24 items-end gap-[3px]" role="img" aria-label="Personas que entran por hora en las lecturas generadas">
        {porHora.map((v, h) => (
          <div key={h} className="flex-1 rounded-t-sm bg-quito-azul-500/80" style={{ height: `${Math.max(v ? 3 : 0, (v / max) * 100)}%` }} title={`${h}:00 · ${n(v)} personas`} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-pizarra"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
    </figure>
  )
}

function Histograma({ tramos }) {
  const max = Math.max(1, ...tramos.map((t) => t.cantidad))
  const total = tramos.reduce((s, t) => s + t.cantidad, 0) || 1
  return (
    <div className="flex flex-col gap-1.5">
      {tramos.map((t) => (
        <div key={t.desde} className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-2 text-xs">
          <span className="text-right tabular-nums text-pizarra">{t.hasta === Infinity ? `≥ ${n(t.desde)} ms` : `${t.desde}–${t.hasta} ms`}</span>
          <div className="h-3 rounded-full bg-cielo/60"><div className="h-full rounded-full bg-quito-azul" style={{ width: `${(t.cantidad / max) * 100}%` }} /></div>
          <span className="tabular-nums text-tinta">{Math.round((t.cantidad / total) * 1000) / 10} %</span>
        </div>
      ))}
    </div>
  )
}

export default function PruebaEstres() {
  const { paradas, avisar, refrescar, modo } = useStore()
  const [cantidad, setCantidad] = useState(2000)
  const [concurrencia, setConcurrencia] = useState(25)
  const [semilla, setSemilla] = useState(() => Date.now())
  const [fase, setFase] = useState('preparar') // preparar | corriendo | cerrando
  const [avance, setAvance] = useState(null)
  const [resultado, setResultado] = useState(null)
  const [historial, setHistorial] = useState([])
  const [error, setError] = useState(null)
  const freno = useRef(null)

  const muestra = useMemo(() => {
    if (!paradas.length) return null
    try {
      const lecturas = generarLecturas(paradas, cantidad, { semilla })
      return { lecturas, resumen: resumenLecturas(lecturas, paradas) }
    } catch (e) { return { error: e.message } }
  }, [paradas, cantidad, semilla])

  const cargarHistorial = useCallback(() => api.pruebasEstres().then(setHistorial).catch((e) => setError(e.message)), [])
  useEffect(() => { cargarHistorial() }, [cargarHistorial])

  // no cerrar la pestaña a mitad de la prueba
  useEffect(() => {
    if (fase !== 'corriendo') return undefined
    const aviso = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [fase])

  const iniciar = async () => {
    if (!muestra?.lecturas) return
    setError(null); setResultado(null); setAvance(null)
    let prueba
    try {
      prueba = await api.iniciarEstres(cantidad, concurrencia)
    } catch (e) { setError(e.message); return }
    setFase('corriendo')
    freno.current = new AbortController()
    try {
      const m = await ejecutarEstres(muestra.lecturas, (l) => api.registrarEstres(prueba.id, l), { concurrencia, alAvance: setAvance, senal: freno.current.signal })
      setFase('cerrando')
      const { histograma, rechazos, ...metricas } = m
      const fin = await api.finalizarEstres(prueba.id, metricas)
      setResultado({ ...fin, histograma, rechazosCliente: rechazos })
      avisar(`Prueba #${fin.id}: ${n(fin.verificadosBd)} lecturas en la base · ${fin.peticionesPorSeg != null ? n(Math.round(fin.peticionesPorSeg)) : '—'} peticiones por segundo`, fin.estado === 'COMPLETADA' ? 'ok' : 'warn')
      if (fin.estado !== 'COMPLETADA' && !m.cancelada) setError(`Sólo ${n(fin.verificadosBd)} de ${n(fin.solicitados)} lecturas llegaron a la base. ${fin.erroresHttp ? `Respuestas con error: ${fin.erroresHttp}.` : ''}`)
      refrescar?.()
    } catch (e) {
      setError(`La prueba #${prueba.id} se interrumpió: ${e.message}`)
      api.finalizarEstres(prueba.id, { peticionesOk: 0, peticionesFallidas: 0, duracionMs: 0, cancelada: true }).catch(() => {})
    } finally {
      setFase('preparar'); setSemilla(Date.now()); cargarHistorial()
    }
  }

  const borrar = async (p) => {
    if (!window.confirm(`¿Borrar la prueba #${p.id}? También se borran sus ${n(p.guardados)} lecturas de la base.`)) return
    try {
      await api.eliminarPruebaEstres(p.id)
      if (resultado?.id === p.id) setResultado(null)
      avisar(`Prueba #${p.id} borrada con sus lecturas`, 'ok')
      cargarHistorial(); refrescar?.()
    } catch (e) { setError(e.message) }
  }

  const corriendo = fase !== 'preparar'
  const r = muestra?.resumen
  const pct = avance ? Math.round((avance.enviadas / avance.total) * 100) : 0

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Gauge className="size-5 text-quito-rojo" />Prueba de estrés con datos válidos</CardTitle>
          <CardDescription>
            Cada lectura viaja en su propia petición por la API REST, con sesión, CSRF y validación, y se guarda en PostgreSQL como la de un contador real.
            No lleva errores a propósito: sale de la demanda oficial del Trolebús, así que queda como dato válido y entra en reportes y recomendaciones.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <p className="text-sm font-semibold text-tinta">Lecturas</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {CANTIDADES_ESTRES.map((c) => (
                  <button key={c} type="button" disabled={corriendo} onClick={() => setCantidad(c)} aria-pressed={cantidad === c}
                    className={`rounded-xl border-2 px-3 py-3 text-center transition-colors disabled:opacity-50 ${cantidad === c ? 'border-quito-azul bg-quito-azul text-white' : 'border-linea hover:border-quito-azul-500'}`}>
                    <span className="block text-xl font-extrabold tabular-nums">{n(c)}</span>
                    <span className={`text-xs ${cantidad === c ? 'text-white/75' : 'text-pizarra'}`}>lecturas</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold text-tinta" id="conc">Peticiones a la vez</p>
              <SegmentedControl aria-labelledby="conc" className="mt-2" fullWidth size="md" radius="xl" disabled={corriendo}
                value={String(concurrencia)} onChange={(v) => setConcurrencia(Number(v))}
                data={CONCURRENCIAS.map((c) => ({ value: String(c), label: `${c} a la vez` }))} />
              <p className="mt-2 text-xs text-pizarra">Como {concurrencia} contadores enviando al mismo tiempo. Más concurrencia, más presión sobre el servidor y la base.</p>
            </div>
          </div>

          {/* Revisión previa: qué se va a enviar y por qué es válido */}
          {muestra?.error && <p role="alert" className="text-sm text-quito-rojo-600">{muestra.error}</p>}
          {r && (
            <section className="rounded-2xl border border-linea p-4 sm:p-5" aria-label="Revisión previa de las lecturas">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 font-bold text-tinta">
                    <ShieldCheck className={`size-5 ${r.validas === r.total ? 'text-emerald-600' : 'text-quito-rojo'}`} />
                    {n(r.validas)} de {n(r.total)} lecturas cumplen las {REGLAS.length} reglas
                  </p>
                  <p className="mt-1 text-sm text-pizarra">{r.paradas} paradas · {r.dias.length} días · {n(r.ingresos)} personas entrando en total</p>
                </div>
                <Button variant="ghost" size="sm" disabled={corriendo} onClick={() => setSemilla(Date.now())}><RefreshCw />Otra muestra</Button>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {r.dias.map((d) => (
                  <span key={d.fecha} className={`rounded-lg px-2.5 py-1 text-xs ${d.tipo === 'LABORABLE' ? 'bg-cielo/70 text-tinta' : 'bg-quito-oro/30 text-tinta'}`}>
                    <strong className="font-semibold">{new Date(d.fecha).toLocaleDateString('es-EC', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Guayaquil' })}</strong>
                    <span className="text-pizarra"> · {n(REFERENCIA.demanda[d.tipo])} viajes/día</span>
                  </span>
                ))}
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                <div>
                  <p className="text-xs font-semibold text-pizarra">Personas que entran, por hora del día</p>
                  <div className="mt-2"><CurvaHoras porHora={r.porHora} /></div>
                  <ul className="mt-4 grid gap-1 text-xs text-pizarra sm:grid-cols-2">
                    {REGLAS.map((t) => <li key={t} className="flex gap-1.5"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />{t}</li>)}
                  </ul>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-pizarra">Algunas lecturas de la muestra</p>
                  <div className="scroll-fino mt-2 overflow-x-auto rounded-xl border border-linea">
                    <table className="w-full min-w-[420px] text-xs">
                      <thead className="bg-papel text-left text-pizarra"><tr><th className="px-2.5 py-1.5">Parada</th><th className="px-2.5 py-1.5">Fecha y hora</th><th className="px-2.5 py-1.5 text-right">Esperan</th><th className="px-2.5 py-1.5 text-right">Entran</th><th className="px-2.5 py-1.5 text-right">Salen</th><th className="px-2.5 py-1.5">Sentido</th></tr></thead>
                      <tbody>
                        {Array.from({ length: 6 }, (_, k) => muestra.lecturas[(Math.floor((k * muestra.lecturas.length) / 6) + k * 5) % muestra.lecturas.length]).map((l) => (
                          <tr key={l.fila} className="border-t border-linea/70">
                            <td className="px-2.5 py-1.5"><span className="font-mono text-pizarra">{l.codigo}</span> {l.parada}</td>
                            <td className="px-2.5 py-1.5 tabular-nums">{new Date(l.registradoEn).toLocaleString('es-EC', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Guayaquil' })}</td>
                            <td className="px-2.5 py-1.5 text-right tabular-nums">{l.personasEspera}</td>
                            <td className="px-2.5 py-1.5 text-right tabular-nums">{l.ingresos}</td>
                            <td className="px-2.5 py-1.5 text-right tabular-nums">{l.salidas}</td>
                            <td className="px-2.5 py-1.5">{l.sentido === 'SN' ? 'S→N' : 'N→S'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-pizarra">
                    Calibrado con {REFERENCIA.fuente}: {n(REFERENCIA.demanda.LABORABLE)} viajes de lunes a viernes, {n(REFERENCIA.demanda.SABADO)} el sábado y {n(REFERENCIA.demanda.DOMINGO)} el domingo,
                    en el horario del circuito C1 (05:00–22:00 entre semana, 06:00–21:00 sábado, 06:00–20:00 domingo). La demanda se reparte entre paradas según su capacidad.
                  </p>
                </div>
              </div>
            </section>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!corriendo ? (
              <Button size="lg" onClick={iniciar} disabled={!r || r.validas !== r.total}><Play />Enviar {n(cantidad)} lecturas, {concurrencia} a la vez</Button>
            ) : (
              <Button size="lg" variant="outline" disabled={fase === 'cerrando'} onClick={() => freno.current?.abort()}><Square />Detener</Button>
            )}
            <p className="text-xs text-pizarra">{modo === 'api' ? 'Va al backend Spring Boot y a PostgreSQL.' : 'Modo local: sin backend, se mide sólo el navegador.'}</p>
          </div>

          {error && (
            <div role="alert" className="flex gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
              <XCircle className="mt-0.5 size-5 shrink-0" />
              <div className="flex-1"><p className="font-bold">La prueba no terminó bien</p><p className="text-sm">{error}</p></div>
              <button className="self-start text-sm font-semibold underline" onClick={() => setError(null)}>Cerrar</button>
            </div>
          )}

          {/* En vivo */}
          {corriendo && (
            <section aria-live="polite" className="rounded-2xl border-2 border-quito-azul/20 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 font-bold text-tinta"><Loader2 className="size-4 animate-spin" />{fase === 'cerrando' ? 'Verificando en la base…' : `Enviando… ${pct} %`}</p>
                <p className="text-sm tabular-nums text-pizarra">{avance ? `${avance.segundos.toFixed(1)} s` : ''}</p>
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-cielo" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avance de la prueba">
                <div className="h-full bg-quito-azul transition-[width] duration-200" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                <Dato valor={`${n(avance?.enviadas)} / ${n(cantidad)}`} etiqueta="peticiones" />
                <Dato valor={avance ? Math.round(avance.porSegundo).toLocaleString('es-EC') : '—'} etiqueta="peticiones por segundo" />
                <Dato valor={ms(avance?.p50)} etiqueta="respuesta típica (p50)" />
                <Dato valor={ms(avance?.p95)} etiqueta="95 % responde en menos de" />
                <Dato valor={n(avance?.fallidas)} etiqueta="con error" tono={avance?.fallidas ? 'text-quito-rojo' : 'text-tinta'} />
              </div>
            </section>
          )}

          {/* Resultado */}
          {resultado && !corriendo && (
            <section aria-live="polite" className="rounded-2xl border border-linea p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-tinta">Prueba #{resultado.id} · {n(resultado.solicitados)} lecturas · {resultado.concurrencia} a la vez</p>
                <Estado estado={resultado.estado} />
              </div>
              <div className={`mt-3 flex items-start gap-3 rounded-xl p-3 ${resultado.verificadosBd === resultado.solicitados ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-950'}`}>
                {resultado.verificadosBd === resultado.solicitados ? <CheckCircle2 className="mt-0.5 size-5 shrink-0" /> : <XCircle className="mt-0.5 size-5 shrink-0" />}
                <p className="text-sm">
                  El navegador recibió <strong>{n(resultado.peticionesOk)}</strong> respuestas de guardado y {modo === 'api' ? 'PostgreSQL tiene' : 'la memoria local tiene'} <strong>{n(resultado.verificadosBd)}</strong> lecturas de esta prueba
                  {resultado.peticionesOk === resultado.verificadosBd ? ': coinciden.' : '. No coinciden: revisa los errores de abajo.'}
                  {resultado.paradasCubiertas != null && ` Cubren ${resultado.paradasCubiertas} paradas en ${resultado.diasCubiertos} días.`}
                </p>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Dato valor={resultado.peticionesPorSeg != null ? n(Math.round(resultado.peticionesPorSeg)) : '—'} etiqueta="peticiones por segundo" tono="text-quito-azul" />
                <Dato valor={resultado.duracionMs != null ? `${(resultado.duracionMs / 1000).toLocaleString('es-EC', { maximumFractionDigits: 1 })} s` : '—'} etiqueta="tiempo total" />
                <Dato valor={ms(resultado.latenciaP50Ms)} etiqueta="respuesta típica (p50)" />
                <Dato valor={ms(resultado.latenciaP95Ms)} etiqueta="95 % en menos de (p95)" />
                <Dato valor={ms(resultado.latenciaP99Ms)} etiqueta="99 % en menos de (p99)" />
                <Dato valor={ms(resultado.latenciaMaxMs)} etiqueta="la más lenta" />
                <Dato valor={ms(resultado.servidorPromedioMs)} etiqueta="validar y guardar en el servidor" />
                <Dato valor={n(resultado.peticionesFallidas)} etiqueta="peticiones con error" tono={resultado.peticionesFallidas ? 'text-quito-rojo' : 'text-tinta'} />
              </div>
              <div className="mt-5 grid gap-6 md:grid-cols-2">
                <div>
                  <p className="text-sm font-bold text-tinta">Cuánto tardó cada respuesta</p>
                  <div className="mt-3"><Histograma tramos={resultado.histograma} /></div>
                </div>
                <div>
                  <p className="text-sm font-bold text-tinta">Errores</p>
                  {!resultado.erroresHttp && !Object.keys(resultado.rechazosPorCodigo ?? {}).length
                    ? <p className="mt-2 text-sm text-pizarra">Ninguno: todas las peticiones respondieron 201 y todas las lecturas pasaron la validación.</p>
                    : (
                      <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                        {resultado.erroresHttp && <li><span className="font-semibold">Respuestas HTTP:</span> {resultado.erroresHttp}</li>}
                        {Object.entries(resultado.rechazosPorCodigo ?? {}).map(([k, v]) => <li key={k}><span className="font-semibold">{MOTIVOS_ESTRES[k] ?? k}:</span> {n(v)}</li>)}
                      </ul>
                    )}
                </div>
              </div>
            </section>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pruebas anteriores</CardTitle>
          <CardDescription>Compara cómo responde el sistema con más lecturas o más concurrencia. Cada prueba está en carga_datos y prueba_estres; al borrarla se borran también sus lecturas.</CardDescription>
        </CardHeader>
        <CardContent>
          {historial.length === 0 ? <p className="text-sm text-pizarra">Todavía no hay pruebas. Elige cuántas lecturas enviar y pulsa el botón de arriba.</p> : (
            <div className="scroll-fino overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-xs text-pizarra">
                  <tr><th className="py-2 pr-3">Prueba</th><th className="py-2 pr-3 text-right">Lecturas</th><th className="py-2 pr-3 text-right">A la vez</th><th className="py-2 pr-3 text-right">Pet./s</th><th className="py-2 pr-3 text-right">p95</th><th className="py-2 pr-3 text-right">En la base</th><th className="py-2 pr-3">Estado</th><th /></tr>
                </thead>
                <tbody>
                  {historial.map((p) => (
                    <tr key={p.id} className={`border-t border-linea/70 ${resultado?.id === p.id ? 'bg-cielo/40' : ''}`}>
                      <td className="py-2 pr-3"><span className="font-semibold text-tinta">#{p.id}</span> <span className="text-xs text-pizarra">{new Date(p.iniciadoEn).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</span></td>
                      <td className="py-2 pr-3 text-right tabular-nums">{n(p.solicitados)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{p.concurrencia}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{p.peticionesPorSeg != null ? n(Math.round(p.peticionesPorSeg)) : '—'}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{ms(p.latenciaP95Ms)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-emerald-700">{n(p.verificadosBd ?? p.guardados)}</td>
                      <td className="py-2 pr-3"><Estado estado={p.estado} /></td>
                      <td className="py-2 text-right"><Button size="sm" variant="ghost" aria-label={`Borrar prueba ${p.id}`} disabled={p.estado === 'EN_PROCESO' && corriendo} onClick={() => borrar(p)}><Trash2 className="size-4" /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
