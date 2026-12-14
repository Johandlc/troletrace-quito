// Integraciones: API REST externa (sensores de conteo y clima Open-Meteo), servicio SOAP para introducir
// datos de afluencia y la API REST interna documentada en Swagger.
import { Fragment, useEffect, useMemo, useState } from 'react'
import { Select, NumberInput, SegmentedControl, Textarea } from '@mantine/core'
import { Radio, CloudSun, Send, FileCode2, BookOpen } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import CargaSoap from '@/components/CargaSoap'
import PruebaEstres from '@/components/PruebaEstres'

const NS = 'urn:troletrace:afluencia:v1'
function sobre(op, codigo, personas, sentido) {
  const cuerpo = op === 'RegistrarAfluencia'
    ? `    <t:RegistrarAfluenciaRequest>\n      <t:codigoParada>${codigo}</t:codigoParada>\n      <t:personasEspera>${personas}</t:personasEspera>\n      <t:sentido>${sentido}</t:sentido>\n    </t:RegistrarAfluenciaRequest>`
    : `    <t:ConsultarParadaRequest>\n      <t:codigoParada>${codigo}</t:codigoParada>\n    </t:ConsultarParadaRequest>`
  return `<?xml version="1.0" encoding="UTF-8"?>\n<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="${NS}">\n  <soap:Body>\n${cuerpo}\n  </soap:Body>\n</soap:Envelope>`
}
const bonito = (xml) => xml.replace(/></g, '>\n<')
function leerRespuesta(xml) {
  try {
    const doc = new DOMParser().parseFromString(xml, 'text/xml')
    const body = doc.getElementsByTagNameNS('http://schemas.xmlsoap.org/soap/envelope/', 'Body')[0]
    const op = body?.firstElementChild
    if (!op) return null
    if (op.localName === 'Fault') return { error: true, campos: [['código', op.getElementsByTagNameNS(NS, 'codigo')[0]?.textContent], ['mensaje', op.getElementsByTagName('faultstring')[0]?.textContent]] }
    return { error: false, campos: [...op.children].map((c) => [c.localName, c.textContent]) }
  } catch { return null }
}

export default function Integracion() {
  const { paradas, modo, avisar, refrescar, puedeEditar } = useStore()
  const [sensores, setSensores] = useState(null)
  const [clima, setClima] = useState(null)
  const [cargando, setCargando] = useState('')
  const [op, setOp] = useState('RegistrarAfluencia')
  const [codigo, setCodigo] = useState('TR-28')
  const [personas, setPersonas] = useState(180)
  const [sentido, setSentido] = useState('SN')
  const [xml, setXml] = useState('')
  const [respuesta, setRespuesta] = useState(null)

  useEffect(() => { setXml(sobre(op, codigo, personas, sentido)) }, [op, codigo, personas, sentido])
  const opciones = useMemo(() => paradas.map((p) => ({ value: p.codigo, label: `${p.codigo}  ${p.nombre}` })), [paradas])
  const parsed = respuesta && leerRespuesta(respuesta.xml)

  const correr = async (tipo, fn) => {
    setCargando(tipo)
    try { await fn() } catch (e) { avisar(e.message, 'error') } finally { setCargando('') }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <h1 className="text-4xl font-extrabold text-quito-azul">Integraciones REST y SOAP</h1>
      <p className="mt-2 max-w-[70ch] text-pizarra">La API externa real es Open-Meteo (clima de Quito, que ajusta las esperas cuando llueve). Los conteos de personas llegan por el servicio SOAP, el conteo en campo, la importación de CSV y un proveedor de sensores; todo termina en PostgreSQL.</p>

      <Tabs defaultValue={puedeEditar ? 'estres' : 'rest'} className="mt-6">
        <TabsList>
          {puedeEditar && <TabsTrigger value="estres">Prueba de estrés</TabsTrigger>}
          {puedeEditar && <TabsTrigger value="cargas">Cargas SOAP masivas</TabsTrigger>}
          <TabsTrigger value="rest">API REST externa</TabsTrigger>
          <TabsTrigger value="soap">Servicio SOAP</TabsTrigger>
          <TabsTrigger value="interna">API REST interna</TabsTrigger>
        </TabsList>

        {puedeEditar && <TabsContent value="estres"><PruebaEstres /></TabsContent>}
        {puedeEditar && <TabsContent value="cargas"><CargaSoap /></TabsContent>}

        <TabsContent value="rest">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Radio className="size-5 text-quito-rojo" />Sensores de conteo (proveedor de prueba)</CardTitle>
                <CardDescription>El cliente REST está listo para un proveedor real de contadores: sólo cambia la variable SENSORES_API_URL (y SENSORES_API_KEY). Mientras no exista uno público para el Trolebús, responde un proveedor de prueba en /simulador/sensores/v1. Cada lectura se valida (parada existente, conteo y fecha válidos, sin repetidos) y se guarda con fuente API_EXTERNA.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={() => correr('sensores', async () => { const r = await api.sincronizarSensores(); setSensores(r); avisar(`${r.guardados} lecturas guardadas`); refrescar() })} disabled={cargando === 'sensores' || !puedeEditar}>
                  {cargando === 'sensores' ? 'Consultando…' : 'Traer conteos ahora'}
                </Button>
                {sensores && (
                  <div className="mt-4">
                    <p className="text-sm text-pizarra">{sensores.fuente}</p>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      {[['recibidas', sensores.recibidos, '#00205B'], ['guardadas', sensores.guardados, '#2F5FB3'], ['rechazadas', sensores.rechazados, '#E4002B']].map(([t, v, c]) => (
                        <div key={t} className="rounded-xl bg-papel p-3"><div className="display text-2xl font-bold tabular" style={{ color: c }}>{v}</div><div className="text-xs text-pizarra">{t}</div></div>
                      ))}
                    </div>
                    {!!sensores.errores?.length && <ul className="mt-3 list-disc pl-5 text-sm text-pizarra">{sensores.errores.slice(0, 6).map((e) => <li key={e}>{e}</li>)}</ul>}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><CloudSun className="size-5 text-quito-azul-500" />Clima de Quito (Open-Meteo)</CardTitle>
                <CardDescription>API pública sin clave. La lectura se guarda en la tabla lectura_clima; si llueve, el planificador aumenta la espera y reduce la velocidad del trole.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" onClick={() => correr('clima', async () => { const c = await api.sincronizarClima(); setClima(c); avisar('Clima guardado'); refrescar() })} disabled={cargando === 'clima' || !puedeEditar}>
                  {cargando === 'clima' ? 'Consultando…' : 'Traer clima actual'}
                </Button>
                {clima && (
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div><dt className="text-pizarra">Condición</dt><dd className="font-bold text-tinta">{clima.descripcion}</dd></div>
                    <div><dt className="text-pizarra">Temperatura</dt><dd className="font-bold text-tinta">{clima.temperatura} °C</dd></div>
                    <div><dt className="text-pizarra">Precipitación</dt><dd className="font-bold text-tinta">{clima.precipitacion} mm</dd></div>
                    <div><dt className="text-pizarra">Probabilidad de lluvia</dt><dd className="font-bold text-tinta">{clima.probabilidadLluvia ?? '—'} %</dd></div>
                  </dl>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="soap">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><FileCode2 className="size-5 text-quito-rojo" />Enviar un sobre SOAP 1.1</CardTitle>
                <CardDescription>POST /ws/afluencia, contrato en <a className="font-semibold text-quito-azul-500 underline" href="/ws/afluencia?wsdl" target="_blank" rel="noreferrer">/ws/afluencia?wsdl</a>. Sólo para el administrador (sesión o HTTP Basic desde otro sistema).</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <SegmentedControl value={op} onChange={setOp} data={[{ value: 'RegistrarAfluencia', label: 'Registrar afluencia' }, { value: 'ConsultarParada', label: 'Consultar parada' }]} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <Select className="sm:col-span-3" label="Parada" searchable data={opciones} value={codigo} onChange={(v) => v && setCodigo(v)} />
                  {op === 'RegistrarAfluencia' && <>
                    <NumberInput className="sm:col-span-2" label="Personas esperando" value={personas} min={0} max={5000} onChange={(v) => setPersonas(Number(v) || 0)} />
                    <Select label="Sentido" data={[{ value: 'SN', label: 'Al norte' }, { value: 'NS', label: 'Al sur' }]} value={sentido} onChange={(v) => v && setSentido(v)} />
                  </>}
                </div>
                <Textarea label="Sobre XML (puedes editarlo)" value={xml} onChange={(e) => setXml(e.currentTarget.value)} autosize minRows={9} styles={{ input: { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 } }} />
                <Button variant="rojo" onClick={() => correr('soap', async () => { const r = await api.soap(xml, op); setRespuesta(r); if (r.status === 200) refrescar() })} disabled={cargando === 'soap' || modo !== 'api'}>
                  <Send />{cargando === 'soap' ? 'Enviando…' : 'Enviar al servicio SOAP'}
                </Button>
                {modo !== 'api' && <p className="text-sm text-quito-rojo-600">El servicio SOAP está en el backend. Arranca Spring Boot para probarlo.</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Respuesta</CardTitle><CardDescription>{respuesta ? `HTTP ${respuesta.status}${respuesta.status === 500 ? ' (soap:Fault)' : ''}` : 'Aún no has enviado nada.'}</CardDescription></CardHeader>
              <CardContent>
                {parsed && (
                  <dl className={`mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl p-4 text-sm ${parsed.error ? 'bg-[#FCDDE3]' : 'bg-cielo/60'}`}>
                    {parsed.campos.map(([k, v]) => <Fragment key={k}><dt className="text-pizarra">{k}</dt><dd className="font-semibold text-tinta">{v}</dd></Fragment>)}
                  </dl>
                )}
                {respuesta && <pre className="scroll-fino max-h-96 overflow-auto rounded-xl bg-tinta p-4 text-xs text-white/90">{bonito(respuesta.xml)}</pre>}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="interna">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><BookOpen className="size-5 text-quito-azul" />Endpoints REST de TroleTrace</CardTitle>
              <CardDescription>Documentación interactiva en <a className="font-semibold text-quito-azul-500 underline" href="/swagger-ui.html" target="_blank" rel="noreferrer">Swagger UI</a>. Todas las respuestas usan el formato {'{ success, message, data }'}.</CardDescription>
            </CardHeader>
            <CardContent>
              <table className="w-full text-sm">
                <tbody>
                  {[
                    ['GET', '/api/v1/movilidad/estado', 'Personas por parada, ocupación y minutos a El Labrador'],
                    ['GET', '/api/v1/movilidad/recomendacion', 'Mejor parada para subir (origenId o lat/lon, destinoId, minuto)'],
                    ['GET', '/api/v1/movilidad/mapa-calor', 'Ocupación promedio por parada y hora'],
                    ['CRUD', '/api/v1/paradas · rutas · unidades · alertas · clima · simulaciones', 'GET, POST, PUT, PATCH, DELETE'],
                    ['CRUD', '/api/v1/afluencias?pagina&tamano&paradaId&fuente', 'Registros de afluencia paginados'],
                    ['CRUD', '/api/v1/auditoria/actividad · /api/v1/usuarios', 'Auditoría y usuarios (ADMIN)'],
                    ['POST', '/api/v1/simulaciones/ejecutar', 'Genera 10 000 registros y alertas'],
                    ['POST', '/api/v1/integracion/externa/sensores/sincronizar', 'API externa de sensores → afluencia'],
                    ['POST', '/api/v1/integracion/externa/clima/sincronizar', 'Open-Meteo → lectura_clima'],
                    ['POST', '/api/v1/pruebas-estres · /{id}/registros', 'Prueba de estrés: abre la prueba y recibe cada lectura válida (201) o la rechaza con su motivo (422)'],
                    ['PUT', '/api/v1/pruebas-estres/{id}/finalizar', 'Cuenta en PostgreSQL lo guardado y guarda latencias y peticiones por segundo'],
                    ['POST', '/api/v1/cargas/simular-soap', 'Carga SOAP simulada de 2 000, 5 000, 10 000 o 100 000 registros'],
                    ['CRUD', '/api/v1/cargas · /api/v1/cargas/{id}/errores', 'Avance, guardados, rechazados y motivo de cada rechazo'],
                    ['SOAP', '/ws/afluencia', 'RegistrarAfluencia, RegistrarAfluenciaLote (hasta 1 000), ConsultarParada'],
                  ].map(([m, r, d]) => (
                    <tr key={r} className="border-b border-linea/70 last:border-0">
                      <td className="py-2 pr-3"><span className="rounded-md bg-quito-azul px-2 py-0.5 text-xs font-bold text-white">{m}</span></td>
                      <td className="py-2 pr-3 font-mono text-xs text-tinta">{r}</td>
                      <td className="py-2 text-pizarra">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
