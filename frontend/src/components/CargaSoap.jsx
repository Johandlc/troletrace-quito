// Cargas SOAP masivas: el administrador elige 2 000, 5 000, 10 000 o 100 000 registros, el backend los manda
// como sobres SOAP reales (1 000 por sobre), guarda en PostgreSQL lo válido y deja cada rechazo con su motivo.
// Esta pantalla sigue el avance y muestra cuántos se guardaron, cuántos no y por qué.
import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Database, Loader2, Trash2, XCircle } from 'lucide-react'
import { api } from '@/api'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Slider } from '@/components/ui/slider'
import { CANTIDADES, MOTIVOS } from '@/lib/cargaSoap'

const n = (v) => (v ?? 0).toLocaleString('es-EC')
const ESTADOS = {
  EN_PROCESO: { texto: 'En proceso', clase: 'bg-quito-azul-500/10 text-quito-azul' },
  COMPLETADA: { texto: 'Completada', clase: 'bg-emerald-100 text-emerald-800' },
  CON_ERRORES: { texto: 'Con rechazos', clase: 'bg-amber-100 text-amber-900' },
  FALLIDA: { texto: 'Falló', clase: 'bg-red-100 text-red-800' },
}

function Estado({ estado }) {
  const e = ESTADOS[estado] ?? { texto: estado, clase: 'bg-cielo text-tinta' }
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${e.clase}`}>{e.texto}</span>
}

export default function CargaSoap() {
  const { avisar, refrescar } = useStore()
  const [pct, setPct] = useState(5)
  const [carga, setCarga] = useState(null)
  const [historial, setHistorial] = useState([])
  const [errorPantalla, setErrorPantalla] = useState(null)
  const [enviando, setEnviando] = useState(0)
  const [filtro, setFiltro] = useState('')
  const [pagina, setPagina] = useState(0)
  const [errores, setErrores] = useState(null)
  const sondeo = useRef(null)

  const cargarHistorial = useCallback(() => api.cargas().then((l) => setHistorial(l.filter((c) => c.tipo !== 'ESTRES'))).catch((e) => setErrorPantalla(e.message)), [])

  const seguir = useCallback((id) => {
    clearTimeout(sondeo.current)
    const paso = async () => {
      try {
        const c = await api.carga(id)
        setCarga(c)
        if (c.estado === 'EN_PROCESO') { sondeo.current = setTimeout(paso, 700); return }
        cargarHistorial()
        refrescar?.()
        if (c.estado === 'FALLIDA') setErrorPantalla(c.mensaje)
        else avisar(`Carga #${c.id}: ${n(c.guardados)} guardados, ${n(c.rechazados)} rechazados`, c.rechazados ? 'warn' : 'ok')
      } catch (e) {
        setErrorPantalla(`No se pudo leer el avance de la carga #${id}: ${e.message}`)
      }
    }
    paso()
  }, [avisar, cargarHistorial, refrescar])

  useEffect(() => {
    cargarHistorial().then(() => {})
    return () => clearTimeout(sondeo.current)
  }, [cargarHistorial])

  // si al abrir la pantalla hay una carga corriendo, la seguimos
  useEffect(() => {
    if (!carga && historial.length) {
      const viva = historial.find((c) => c.estado === 'EN_PROCESO')
      seguir((viva ?? historial[0]).id)
    }
  }, [historial, carga, seguir])

  useEffect(() => {
    if (!carga || carga.estado === 'EN_PROCESO' || !carga.rechazados) { setErrores(null); return }
    api.erroresCarga(carga.id, filtro, pagina, 25).then(setErrores).catch((e) => setErrorPantalla(e.message))
  }, [carga?.id, carga?.estado, carga?.rechazados, filtro, pagina]) // eslint-disable-line react-hooks/exhaustive-deps

  const iniciar = async (cantidad) => {
    setErrorPantalla(null); setEnviando(cantidad); setFiltro(''); setPagina(0)
    try {
      const c = await api.simularCargaSoap(cantidad, pct)
      setCarga(c)
      cargarHistorial()
      seguir(c.id)
    } catch (e) {
      setErrorPantalla(e.message)
    } finally { setEnviando(0) }
  }

  const borrar = async (c) => {
    if (!window.confirm(`¿Borrar la carga #${c.id}? También se borran sus ${n(c.guardados)} registros de afluencia y sus rechazos.`)) return
    try {
      await api.eliminarCarga(c.id)
      if (carga?.id === c.id) setCarga(null)
      avisar(`Carga #${c.id} borrada`, 'ok')
      cargarHistorial(); refrescar?.()
    } catch (e) { setErrorPantalla(e.message) }
  }

  const corriendo = carga?.estado === 'EN_PROCESO'
  const avance = carga ? Math.round((carga.procesados / carga.solicitados) * 100) : 0
  const totalPaginas = errores ? Math.max(1, Math.ceil(errores.total / errores.tamano)) : 1

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Database className="size-5 text-quito-rojo" />Simular una carga SOAP</CardTitle>
          <CardDescription>Se generan lecturas de contadores y se envían como sobres SOAP reales (RegistrarAfluenciaLote, 1 000 registros por sobre). Cada registro se valida contra el WSDL y contra la base: lo válido se guarda en la tabla afluencia unido a la carga, y cada rechazo queda en carga_error con su fila y su motivo.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="pct-errores" className="text-sm font-semibold text-tinta">Registros con errores a propósito</label>
              <span className="text-lg font-extrabold tabular-nums text-quito-azul">{pct} %</span>
            </div>
            <Slider id="pct-errores" aria-label="Porcentaje de registros con errores" min={0} max={30} step={1} value={[pct]} onValueChange={([v]) => setPct(v)} disabled={corriendo} className="mt-2" />
            <p className="mt-1 text-xs text-pizarra">Parada inexistente, personas negativas o sobre 5 000, fecha futura o mal escrita, sentido inválido y lecturas repetidas.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CANTIDADES.map((c) => (
              <Button key={c} size="lg" variant={c === 100000 ? 'default' : 'outline'} disabled={corriendo || !!enviando} onClick={() => iniciar(c)} className="h-auto flex-col py-3">
                {enviando === c ? <Loader2 className="size-5 animate-spin" /> : <span className="text-xl font-extrabold tabular-nums">{n(c)}</span>}
                <span className="text-xs font-medium opacity-80">registros</span>
              </Button>
            ))}
          </div>

          {errorPantalla && (
            <div role="alert" className="flex gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
              <XCircle className="mt-0.5 size-5 shrink-0" />
              <div className="flex-1">
                <p className="font-bold">La carga no se pudo completar</p>
                <p className="text-sm">{errorPantalla}</p>
              </div>
              <button className="self-start text-sm font-semibold underline" onClick={() => setErrorPantalla(null)}>Cerrar</button>
            </div>
          )}

          {carga && (
            <section aria-live="polite" className="rounded-2xl border border-linea p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-tinta">Carga #{carga.id} · {n(carga.solicitados)} registros · {carga.porcentajeErrores} % con errores</p>
                <Estado estado={carga.estado} />
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-cielo" role="progressbar" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} aria-label="Avance de la carga">
                <div className="flex h-full transition-[width] duration-500" style={{ width: `${avance}%` }}>
                  <div className="h-full bg-emerald-500" style={{ width: `${carga.procesados ? (carga.guardados / carga.procesados) * 100 : 0}%` }} />
                  <div className="h-full flex-1 bg-quito-rojo" />
                </div>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-cielo/60 p-3"><p className="text-2xl font-extrabold tabular-nums text-tinta">{n(carga.procesados)}</p><p className="text-xs text-pizarra">procesados de {n(carga.solicitados)}</p></div>
                <div className="rounded-xl bg-emerald-50 p-3"><p className="flex items-center justify-center gap-1 text-2xl font-extrabold tabular-nums text-emerald-700"><CheckCircle2 className="size-5" />{n(carga.guardados)}</p><p className="text-xs text-emerald-900">guardados en la base</p></div>
                <div className="rounded-xl bg-red-50 p-3"><p className="flex items-center justify-center gap-1 text-2xl font-extrabold tabular-nums text-quito-rojo"><AlertTriangle className="size-5" />{n(carga.rechazados)}</p><p className="text-xs text-red-900">no se guardaron</p></div>
              </div>
              {corriendo && <p className="mt-3 flex items-center gap-2 text-sm text-pizarra"><Loader2 className="size-4 animate-spin" />Procesando… {avance} %</p>}
              {!corriendo && carga.mensaje && <p className="mt-3 text-sm text-pizarra">{carga.mensaje}{carga.duracionMs != null && ` · ${(carga.duracionMs / 1000).toLocaleString('es-EC', { maximumFractionDigits: 1 })} s`}</p>}

              {!corriendo && carga.erroresPorCodigo && Object.keys(carga.erroresPorCodigo).length > 0 && (
                <div className="mt-5">
                  <p className="text-sm font-bold text-tinta">Por qué no se guardaron</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button onClick={() => { setFiltro(''); setPagina(0) }} className={`rounded-full border px-3 py-1 text-xs font-semibold ${!filtro ? 'border-quito-azul bg-quito-azul text-white' : 'border-linea text-tinta'}`}>Todos · {n(carga.rechazados)}</button>
                    {Object.entries(carga.erroresPorCodigo).map(([cod, cant]) => (
                      <button key={cod} onClick={() => { setFiltro(cod); setPagina(0) }} className={`rounded-full border px-3 py-1 text-xs font-semibold ${filtro === cod ? 'border-quito-azul bg-quito-azul text-white' : 'border-linea text-tinta'}`}>{MOTIVOS[cod] ?? cod} · {n(cant)}</button>
                    ))}
                  </div>
                  {errores && (
                    <>
                      <div className="scroll-fino mt-3 max-h-80 overflow-auto rounded-xl border border-linea">
                        <table className="w-full text-sm">
                          <thead className="sticky top-0 bg-white text-left text-xs text-pizarra"><tr><th className="px-3 py-2">Fila</th><th className="px-3 py-2">Parada</th><th className="px-3 py-2">Motivo</th></tr></thead>
                          <tbody>
                            {errores.contenido.map((e) => (
                              <tr key={e.id} className="border-t border-linea/70">
                                <td className="px-3 py-1.5 tabular-nums text-pizarra">{n(e.fila)}</td>
                                <td className="px-3 py-1.5 font-mono text-xs">{e.codigoParada || '—'}</td>
                                <td className="px-3 py-1.5"><span className="font-semibold text-tinta">{MOTIVOS[e.codigo] ?? e.codigo}.</span> <span className="text-pizarra">{e.mensaje}</span></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-pizarra">
                        <span>{n(errores.total)} rechazos · página {pagina + 1} de {n(totalPaginas)}</span>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)}>Anterior</Button>
                          <Button size="sm" variant="outline" disabled={pagina + 1 >= totalPaginas} onClick={() => setPagina((p) => p + 1)}>Siguiente</Button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cargas anteriores</CardTitle>
          <CardDescription>Cada carga está en la tabla carga_datos. Al borrarla se borran también sus registros de afluencia, sus rechazos y sus alertas (llaves foráneas con ON DELETE CASCADE).</CardDescription>
        </CardHeader>
        <CardContent>
          {historial.length === 0 ? <p className="text-sm text-pizarra">Todavía no hay cargas. Elige una cantidad arriba para hacer la primera.</p> : (
            <div className="scroll-fino overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-pizarra"><tr><th className="py-2 pr-3">Carga</th><th className="py-2 pr-3">Origen</th><th className="py-2 pr-3 text-right">Registros</th><th className="py-2 pr-3 text-right">Guardados</th><th className="py-2 pr-3 text-right">No guardados</th><th className="py-2 pr-3">Estado</th><th /></tr></thead>
                <tbody>
                  {historial.map((c) => (
                    <tr key={c.id} className={`border-t border-linea/70 ${carga?.id === c.id ? 'bg-cielo/40' : ''}`}>
                      <td className="py-2 pr-3"><button className="font-semibold text-quito-azul-500 underline" onClick={() => { setFiltro(''); setPagina(0); seguir(c.id) }}>#{c.id}</button> <span className="text-xs text-pizarra">{new Date(c.iniciadoEn).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</span></td>
                      <td className="py-2 pr-3 text-xs">{c.tipo === 'SOAP_SIMULADO' ? 'Simulada' : c.tipo === 'SOAP' ? 'Sistema externo' : c.tipo}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{n(c.solicitados)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-emerald-700">{n(c.guardados)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-quito-rojo">{n(c.rechazados)}</td>
                      <td className="py-2 pr-3"><Estado estado={c.estado} /></td>
                      <td className="py-2 text-right"><Button size="sm" variant="ghost" aria-label={`Borrar carga ${c.id}`} disabled={c.estado === 'EN_PROCESO'} onClick={() => borrar(c)}><Trash2 className="size-4" /></Button></td>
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
