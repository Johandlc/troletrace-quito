// Integraciones: cargas recibidas del sistema externo (SOAP, vistas por REST), prueba de estrés, API REST externa
// (sensores y clima Open-Meteo) y la API REST interna. El front principal sólo usa REST.
import { useState } from 'react'
import { Radio, CloudSun, FileCode2, BookOpen } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import CargaSoap from '@/components/CargaSoap'
import PruebaEstres from '@/components/PruebaEstres'

const SIMULADOR = import.meta.env.VITE_SIMULADOR_URL ?? 'http://localhost:5174'

export default function Integracion() {
  const { avisar, refrescar, puedeEditar } = useStore()
  const [sensores, setSensores] = useState(null)
  const [clima, setClima] = useState(null)
  const [cargando, setCargando] = useState('')

  const correr = async (tipo, fn) => {
    setCargando(tipo)
    try { await fn() } catch (e) { avisar(e.message, 'error') } finally { setCargando('') }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <h1 className="text-4xl font-extrabold text-quito-azul">Integraciones</h1>
      <p className="mt-2 max-w-[70ch] text-pizarra">La API externa real es Open-Meteo (clima de Quito, que ajusta las esperas cuando llueve). Los conteos de personas llegan por el servicio SOAP, el conteo en campo, la importación de CSV y un proveedor de sensores; todo termina en PostgreSQL.</p>

      <Tabs defaultValue={puedeEditar ? 'cargas' : 'rest'} className="mt-6">
        <TabsList>
          {puedeEditar && <TabsTrigger value="estres">Prueba de estrés</TabsTrigger>}
          {puedeEditar && <TabsTrigger value="cargas">Cargas recibidas</TabsTrigger>}
          <TabsTrigger value="rest">API REST externa</TabsTrigger>
          <TabsTrigger value="soap">Sistema externo (SOAP)</TabsTrigger>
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
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><FileCode2 className="size-5 text-quito-rojo" />Servicio SOAP para el sistema externo</CardTitle>
                <CardDescription>
                  El sistema de contadores de pasajeros es otra aplicación (el simulador, en <a className="font-semibold text-quito-azul-500 underline" href={SIMULADOR} target="_blank" rel="noreferrer">{SIMULADOR}</a>).
                  Envía sus cargas por SOAP a <span className="font-mono">/ws/afluencia</span> con el contrato <a className="font-semibold text-quito-azul-500 underline" href="/ws/afluencia?wsdl" target="_blank" rel="noreferrer">/ws/afluencia?wsdl</a>.
                  Esta pantalla sólo usa REST: el reporte de cada carga está en la pestaña Cargas recibidas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <table className="w-full text-sm">
                  <tbody>
                    {[
                      ['EnviarLote', 'Recibe un lote de 1 a 5 000 filas del CSV. El primero abre la carga; el último la cierra. Responde insertados, duplicados y rechazados, con el número de línea de cada problema.'],
                      ['ConsultarCarga', 'Estado y totales de una carga, con los primeros errores y su línea.'],
                      ['RegistrarAfluencia', 'Una lectura suelta de un contador.'],
                      ['ConsultarParada', 'Ocupación actual de una parada.'],
                    ].map(([op, d]) => (
                      <tr key={op} className="border-b border-linea/70 last:border-0">
                        <td className="py-2 pr-3 align-top font-mono text-xs font-bold text-quito-azul">{op}</td>
                        <td className="py-2 text-pizarra">{d}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-4 text-sm text-pizarra">Cada sobre lleva la credencial del sistema externo en la cabecera (<span className="font-mono">Credencial: sistema y clave</span>). Si falta o no es válida, o el lote está mal formado, la respuesta es un <span className="font-mono">soap:Fault</span> con su código.</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>¿Por qué SOAP aquí y REST adentro?</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm text-pizarra">
                <p>El sistema externo impone un contrato formal: el WSDL fija tipos, operaciones y errores, y con él genera su cliente (<span className="font-mono">wsimport</span>). Si el XML no cumple, se rechaza antes de tocar la base.</p>
                <p>La app propia usa REST con JSON y JWT: es más liviana y la controlamos de punta a punta.</p>
                <p>Ambos caminos llaman al mismo servicio (<span className="font-mono">AfluenciaService</span>) con las mismas reglas (<span className="font-mono">ReglasAfluencia</span>).</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="interna">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><BookOpen className="size-5 text-quito-azul" />Endpoints REST de TroleTrace</CardTitle>
              <CardDescription>Documentación interactiva en <a className="font-semibold text-quito-azul-500 underline" href="/swagger-ui.html" target="_blank" rel="noreferrer">Swagger UI</a>. Respuestas correctas: {'{ success, message, data }'}; errores: ApiError {'{ status, error, mensaje, campos }'}. Crear responde 201 + Location y eliminar 204.</CardDescription>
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
                    ['POST', '/api/v1/auth/login · /auth/registro', 'Devuelven el JWT (Authorization: Bearer) · GET /auth/disponible para la validación asíncrona'],
                    ['POST', '/api/v1/abordajes', 'Operación transaccional: unidad + afluencia + abordaje + alerta, todo o nada (201 · 409)'],
                    ['POST', '/api/v1/pruebas-estres · /{id}/registros', 'Prueba de estrés: abre la prueba y recibe cada lectura válida (201) o la rechaza con su motivo (409)'],
                    ['PUT', '/api/v1/pruebas-estres/{id}/finalizar', 'Cuenta en PostgreSQL lo guardado y guarda latencias y peticiones por segundo'],
                    ['GET', '/api/v1/cargas · /api/v1/cargas/{id}/errores', 'Cargas del sistema externo: insertadas, duplicadas, rechazadas y línea de cada error (paginado)'],
                    ['SOAP', '/ws/afluencia', 'Sólo para el sistema externo: EnviarLote, ConsultarCarga, RegistrarAfluencia, ConsultarParada'],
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
