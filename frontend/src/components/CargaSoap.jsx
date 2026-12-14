// Cargas recibidas del sistema externo. El sistema de contadores (otra aplicación) las envía por SOAP en lotes;
// aquí el front principal sólo las CONSULTA por REST: avance lote por lote, insertadas, duplicadas y rechazadas,
// y el número de línea del CSV de cada fila que no entró (paginado en el servidor).
import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Copy, Database, Loader2, RefreshCw, Trash2, XCircle } from 'lucide-react'
import { api } from '@/api'
import { useStore } from '@/store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const n = (v) => (v ?? 0).toLocaleString('es-EC')
const SIMULADOR = import.meta.env.VITE_SIMULADOR_URL ?? 'http://localhost:5174'
const ESTADOS = {
  EN_PROCESO: { texto: 'Recibiendo', clase: 'bg-quito-azul-500/10 text-quito-azul' },
  COMPLETADA: { texto: 'Completa', clase: 'bg-emerald-100 text-emerald-800' },
  CON_ERRORES: { texto: 'Con observaciones', clase: 'bg-amber-100 text-amber-900' },
  FALLIDA: { texto: 'Falló', clase: 'bg-red-100 text-red-800' },
}
export const MOTIVOS = {
  DUPLICADO: 'Ya existía (duplicada)',
  PARADA_DESCONOCIDA: 'Parada inexistente',
  PARADA_INACTIVA: 'Parada fuera de servicio',
  CAMPO_VACIO: 'Campo vacío',
  FORMATO_NUMERO: 'Número mal escrito',
  FORMATO_FECHA: 'Fecha mal escrita',
  PERSONAS_FUERA_DE_RANGO: 'Personas fuera de rango',
  CONTEO_INVALIDO: 'Ingresos o salidas inválidos',
  FECHA_FUTURA: 'Fecha en el futuro',
  SENTIDO_INVALIDO: 'Sentido inválido',
  XML_INVALIDO: 'No cumple el contrato',
  ELEMENTO_DESCONOCIDO: 'Elemento desconocido',
}

function Estado({ estado }) {
  const e = ESTADOS[estado] ?? { texto: estado, clase: 'bg-cielo text-tinta' }
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${e.clase}`}>{e.texto}</span>
}

export default function CargaSoap() {
  const { avisar, refrescar, modo } = useStore()
  const [historial, setHistorial] = useState([])
  const [carga, setCarga] = useState(null)
  const [errores, setErrores] = useState(null)
  const [filtro, setFiltro] = useState('')
  const [pagina, setPagina] = useState(0)
  const [error, setError] = useState(null)
  const sondeo = useRef(null)

  const cargarHistorial = useCallback(() => api.cargas().then((l) => setHistorial(l.filter((c) => c.tipo !== 'ESTRES'))).catch((e) => setError(e.message)), [])

  const seguir = useCallback((id) => {
    clearTimeout(sondeo.current)
    const paso = async () => {
      try {
        const c = await api.carga(id)
        setCarga(c)
        if (c.estado === 'EN_PROCESO') { sondeo.current = setTimeout(paso, 1000); return }
        cargarHistorial(); refrescar?.()
      } catch (e) { setError(`No se pudo leer la carga #${id}: ${e.message}`) }
    }
    paso()
  }, [cargarHistorial, refrescar])

  useEffect(() => { cargarHistorial(); return () => clearTimeout(sondeo.current) }, [cargarHistorial])
  // nuevas cargas del sistema externo: se revisa la lista cada 5 s
  useEffect(() => { const t = setInterval(cargarHistorial, 5000); return () => clearInterval(t) }, [cargarHistorial])
  useEffect(() => {
    if (!carga && historial.length) seguir((historial.find((c) => c.estado === 'EN_PROCESO') ?? historial[0]).id)
  }, [historial, carga, seguir])

  useEffect(() => {
    if (!carga || !(carga.rechazados + (carga.duplicados ?? 0))) { setErrores(null); return }
    api.erroresCarga(carga.id, filtro, pagina, 20).then(setErrores).catch((e) => setError(e.message))
  }, [carga?.id, carga?.procesados, filtro, pagina]) // eslint-disable-line react-hooks/exhaustive-deps

  const borrar = async (c) => {
    if (!window.confirm(`¿Borrar la carga #${c.id}? También se borran sus ${n(c.guardados)} registros de afluencia y su reporte.`)) return
    try {
      await api.eliminarCarga(c.id)
      if (carga?.id === c.id) setCarga(null)
      avisar(`Carga #${c.id} borrada`, 'ok')
      cargarHistorial(); refrescar?.()
    } catch (e) { setError(e.message) }
  }

  const corriendo = carga?.estado === 'EN_PROCESO'
  const avance = carga ? Math.round((carga.procesados / carga.solicitados) * 100) : 0
  const totalPaginas = errores ? Math.max(1, Math.ceil(errores.total / errores.tamano)) : 1

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Database className="size-5 text-quito-rojo" />Cargas del sistema externo</CardTitle>
          <CardDescription>
            Las envía el sistema de contadores de pasajeros desde su propia pantalla (<a className="font-semibold text-quito-azul-500 underline" href={SIMULADOR} target="_blank" rel="noreferrer">simulador del sistema externo</a>):
            elige un CSV, lo divide en lotes y manda cada lote por SOAP. Cada lote se valida fila por fila y se guarda en una transacción;
            las filas repetidas no detienen la carga.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {modo !== 'api' && <p className="rounded-xl bg-cielo/60 px-4 py-3 text-sm text-tinta">Las cargas llegan al backend: arranca Spring Boot para verlas.</p>}
          {error && (
            <div role="alert" className="flex gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
              <XCircle className="mt-0.5 size-5 shrink-0" />
              <p className="flex-1 text-sm">{error}</p>
              <button className="self-start text-sm font-semibold underline" onClick={() => setError(null)}>Cerrar</button>
            </div>
          )}

          {carga ? (
            <section aria-live="polite" className="rounded-2xl border border-linea p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-tinta">Carga #{carga.id} · {carga.archivo ?? 'sin nombre'}</p>
                  <p className="text-xs text-pizarra">{carga.sistemaExterno ?? 'Sistema externo'} · {n(carga.lotes)} lotes{carga.tamanoLote ? ` de hasta ${n(carga.tamanoLote)}` : ''} · {new Date(carga.iniciadoEn).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</p>
                </div>
                <Estado estado={carga.estado} />
              </div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-cielo" role="progressbar" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} aria-label="Avance de la carga">
                <div className="flex h-full transition-[width] duration-500" style={{ width: `${avance}%` }}>
                  <div className="h-full bg-emerald-500" style={{ width: `${carga.procesados ? (carga.guardados / carga.procesados) * 100 : 0}%` }} />
                  <div className="h-full bg-quito-oro" style={{ width: `${carga.procesados ? (carga.duplicados / carga.procesados) * 100 : 0}%` }} />
                  <div className="h-full flex-1 bg-quito-rojo" />
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
                <div className="rounded-xl bg-cielo/60 p-3"><p className="text-2xl font-extrabold tabular-nums text-tinta">{n(carga.procesados)}</p><p className="text-xs text-pizarra">de {n(carga.solicitados)} filas</p></div>
                <div className="rounded-xl bg-emerald-50 p-3"><p className="flex items-center justify-center gap-1 text-2xl font-extrabold tabular-nums text-emerald-700"><CheckCircle2 className="size-5" />{n(carga.guardados)}</p><p className="text-xs text-emerald-900">insertadas</p></div>
                <div className="rounded-xl bg-amber-50 p-3"><p className="flex items-center justify-center gap-1 text-2xl font-extrabold tabular-nums text-amber-800"><Copy className="size-5" />{n(carga.duplicados)}</p><p className="text-xs text-amber-900">duplicadas</p></div>
                <div className="rounded-xl bg-red-50 p-3"><p className="flex items-center justify-center gap-1 text-2xl font-extrabold tabular-nums text-quito-rojo"><AlertTriangle className="size-5" />{n(carga.rechazados)}</p><p className="text-xs text-red-900">rechazadas</p></div>
              </div>
              {corriendo && <p className="mt-3 flex items-center gap-2 text-sm text-pizarra"><Loader2 className="size-4 animate-spin" />Llegando lotes… {avance} %</p>}
              {!corriendo && carga.mensaje && <p className="mt-3 text-sm text-pizarra">{carga.mensaje}{carga.duracionMs != null && ` · ${(carga.duracionMs / 1000).toLocaleString('es-EC', { maximumFractionDigits: 1 })} s`}</p>}

              {carga.erroresPorCodigo && Object.keys(carga.erroresPorCodigo).length > 0 && (
                <div className="mt-5">
                  <p className="text-sm font-bold text-tinta">Filas que no entraron, con su línea del CSV</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button onClick={() => { setFiltro(''); setPagina(0) }} className={`rounded-full border px-3 py-1 text-xs font-semibold ${!filtro ? 'border-quito-azul bg-quito-azul text-white' : 'border-linea text-tinta'}`}>Todas · {n(carga.rechazados + carga.duplicados)}</button>
                    {Object.entries(carga.erroresPorCodigo).map(([cod, cant]) => (
                      <button key={cod} onClick={() => { setFiltro(cod); setPagina(0) }} className={`rounded-full border px-3 py-1 text-xs font-semibold ${filtro === cod ? 'border-quito-azul bg-quito-azul text-white' : 'border-linea text-tinta'}`}>{MOTIVOS[cod] ?? cod} · {n(cant)}</button>
                    ))}
                  </div>
                  {errores && (
                    <>
                      <div className="scroll-fino mt-3 max-h-80 overflow-auto rounded-xl border border-linea">
                        <table className="w-full text-sm">
                          <thead className="sticky top-0 bg-white text-left text-xs text-pizarra"><tr><th className="px-3 py-2">Línea</th><th className="px-3 py-2">Parada</th><th className="px-3 py-2">Motivo</th></tr></thead>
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
                        <span>{n(errores.total)} filas · página {pagina + 1} de {n(totalPaginas)} (paginado en el servidor)</span>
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
          ) : modo === 'api' && <p className="text-sm text-pizarra">Todavía no llegó ninguna carga. Abre el simulador del sistema externo y envía un CSV.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Historial de cargas</CardTitle>
            <CardDescription>Tabla carga_datos. Al borrar una carga se borran también sus registros, su reporte y sus alertas (ON DELETE CASCADE).</CardDescription>
          </div>
          <Button size="sm" variant="ghost" onClick={cargarHistorial} aria-label="Actualizar"><RefreshCw className="size-4" /></Button>
        </CardHeader>
        <CardContent>
          {historial.length === 0 ? <p className="text-sm text-pizarra">Sin cargas.</p> : (
            <div className="scroll-fino overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-xs text-pizarra"><tr><th className="py-2 pr-3">Carga</th><th className="py-2 pr-3">Sistema · archivo</th><th className="py-2 pr-3 text-right">Filas</th><th className="py-2 pr-3 text-right">Insertadas</th><th className="py-2 pr-3 text-right">Duplicadas</th><th className="py-2 pr-3 text-right">Rechazadas</th><th className="py-2 pr-3">Estado</th><th /></tr></thead>
                <tbody>
                  {historial.map((c) => (
                    <tr key={c.id} className={`border-t border-linea/70 ${carga?.id === c.id ? 'bg-cielo/40' : ''}`}>
                      <td className="py-2 pr-3"><button className="font-semibold text-quito-azul-500 underline" onClick={() => { setFiltro(''); setPagina(0); seguir(c.id) }}>#{c.id}</button> <span className="text-xs text-pizarra">{new Date(c.iniciadoEn).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</span></td>
                      <td className="py-2 pr-3 text-xs">{c.sistemaExterno ?? c.tipo}{c.archivo ? ` · ${c.archivo}` : ''}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{n(c.solicitados)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-emerald-700">{n(c.guardados)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-amber-800">{n(c.duplicados)}</td>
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
