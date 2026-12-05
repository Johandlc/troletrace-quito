// Tablero del flujo de personas: indicadores, curva del día, mapa de calor, paradas más llenas, clima y alertas.
import { useEffect, useState } from 'react'
import { Thermometer, CloudSun, Bell, Users, Gauge, BusFront } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NivelBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MapaCalor } from '@/components/charts/MapaCalor'
import { CurvaDia, agruparPorSector } from '@/components/charts/CurvaDia'
import { minutoQuito, INICIO_SERVICIO, FIN_SERVICIO } from '@/lib/modelo'

export default function Flujo() {
  const { paradas, version, avisar, refrescar, puedeEditar, esAdmin, vivo: conexion } = useStore()
  const [resumen, setResumen] = useState(null)
  const [estado, setEstado] = useState(null)
  const [calor, setCalor] = useState(null)
  const [serie, setSerie] = useState(null)
  const [alertas, setAlertas] = useState(null)
  const [fuera, setFuera] = useState(false)

  useEffect(() => {
    let vivo = true
    const cargar = async () => {
      const m = minutoQuito()
      const fuera = m < INICIO_SERVICIO || m > FIN_SERVICIO
      // Fuera del horario de servicio se muestra la hora pico de la mañana como referencia.
      const [r, e, c] = await Promise.all([api.resumen(), api.estado(fuera ? 7 * 60 + 15 : undefined), api.mapaCalor()])
      if (vivo) setFuera(fuera)
      if (!vivo) return
      setResumen(r); setEstado(e); setCalor(c)
      if (r.ultimaSimulacionId) api.serie(r.ultimaSimulacionId, 15).then((s) => vivo && setSerie(agruparPorSector(s, paradas)))
      // Las alertas y los registros crudos son información del administrador (el backend responde 403 a un usuario).
      if (esAdmin) api.listar('alertas').then((a) => vivo && setAlertas(a.filter((x) => !x.atendida).slice(0, 6))).catch(() => vivo && setAlertas(null))
    }
    cargar()
    // Con la conexión en vivo (SSE) los datos llegan solos; si se cae, se vuelve a preguntar cada 30 s.
    const id = conexion === 'vivo' ? null : setInterval(cargar, 30000)
    return () => { vivo = false; clearInterval(id) }
  }, [version, paradas, esAdmin, conexion])

  const sincronizarClima = async () => {
    try { const c = await api.sincronizarClima(); avisar(`Clima actualizado: ${c.descripcion}, ${c.temperatura} °C`); refrescar() } catch (e) { avisar(e.message, 'error') }
  }
  const atender = async (a) => {
    try { await api.actualizar('alertas', a.id, { atendida: true, atendidaEn: Date.now() }); avisar('Alerta marcada como atendida'); refrescar() } catch (e) { avisar(e.message, 'error') }
  }
  const top = estado ? [...estado.paradas].sort((a, b) => b.ocupacionPct - a.ocupacionPct).slice(0, 8) : []
  const nombre = (id) => paradas.find((p) => p.id === id)?.nombre ?? `#${id}`

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <h1 className="text-4xl font-extrabold text-quito-azul">Flujo de personas en el corredor</h1>
      <p className="mt-2 max-w-[70ch] text-pizarra">{esAdmin ? 'Se actualiza en vivo con cada registro de afluencia que llega a PostgreSQL: simulación, sensores (API externa), SOAP y registros manuales.' : 'Cuánta gente espera en el corredor y a qué horas se llena, para que elijas cuándo y desde dónde viajar. Se actualiza en vivo.'}</p>

      {fuera && <p className="mt-4 rounded-xl bg-cielo/70 px-4 py-3 text-sm text-quito-azul">El Trolebús opera de 05:30 a 23:00. Ahora está fuera de servicio, así que ves el corredor a las 07:15, la hora pico de la mañana.</p>}
      {resumen && (
        <div className={`mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius)] border border-linea bg-linea ${esAdmin ? 'md:grid-cols-4' : 'md:grid-cols-3 [&>*:first-child]:col-span-2 md:[&>*:first-child]:col-span-1'}`}>
          <Indicador icon={Users} valor={(fuera ? estado?.personasEsperando ?? 0 : resumen.personasEsperando).toLocaleString('es-EC')} texto={`personas esperando a las ${estado?.hora ?? ''}`} />
          <Indicador icon={Gauge} valor={`${fuera ? top[0]?.ocupacionPct ?? 0 : resumen.ocupacionMaximaPct} %`} texto={`parada más llena: ${fuera ? top[0]?.nombre ?? 'ninguna' : resumen.paradaMasCongestionada ?? 'ninguna'}`} />
          <Indicador icon={BusFront} valor={resumen.unidadesOperativas} texto={`unidades operativas en ${resumen.rutasActivas} circuitos`} />
          {esAdmin && <Indicador icon={Bell} valor={resumen.alertasPendientes} texto={`alertas pendientes, ${resumen.registrosAfluencia.toLocaleString('es-EC')} registros`} />}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader><CardTitle>Así se mueve un día en el Trolebús</CardTitle><CardDescription>Personas esperando en todas las paradas (última simulación), por sector. La línea dorada marca la hora actual.</CardDescription></CardHeader>
          <CardContent>{serie ? <CurvaDia serie={serie} marcador={minutoQuito()} /> : <p className="text-pizarra">Ejecuta una simulación para ver la curva del día.</p>}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Clima en Quito</CardTitle><CardDescription>API externa Open-Meteo. Con lluvia se espera más gente y el trole va más lento.</CardDescription></CardHeader>
          <CardContent>
            {estado?.clima
              ? <div className="flex items-center gap-4"><CloudSun className="size-12 text-quito-azul-500" /><div><div className="display text-3xl font-bold text-quito-azul">{estado.temperatura} °C</div><div className="text-pizarra">{estado.clima}{estado.lluvia ? ', ajuste por lluvia activo' : ''}</div></div></div>
              : <p className="flex items-center gap-2 text-pizarra"><Thermometer className="size-5" />Sin lectura de las últimas 3 horas.</p>}
            {esAdmin && <Button className="mt-4" variant="outline" size="sm" onClick={sincronizarClima}>Traer clima de Open-Meteo</Button>}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader><CardTitle>Ocupación por parada y hora</CardTitle><CardDescription>Promedio de todos los registros. Azul holgada, amarillo moderada, naranja llena, rojo saturada.</CardDescription></CardHeader>
          <CardContent><MapaCalor datos={calor} /></CardContent>
        </Card>
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader><CardTitle>Las más llenas a las {estado?.hora}</CardTitle></CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2.5">
                {top.map((p) => (
                  <li key={p.paradaId} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-semibold text-tinta">{p.nombre}</span>
                    <span className="flex items-center gap-2"><span className="tabular text-sm text-pizarra">{p.personas}</span><NivelBadge nivel={p.nivel} pct={p.ocupacionPct} /></span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          {esAdmin && <Card>
            <CardHeader><CardTitle>Alertas de congestión</CardTitle></CardHeader>
            <CardContent>
              {Array.isArray(alertas) && !alertas.length && <p className="text-sm text-pizarra">No hay alertas pendientes.</p>}
              {Array.isArray(alertas) && (
                <ul className="flex flex-col gap-3">
                  {alertas.map((a) => (
                    <li key={a.id} className="rounded-xl border border-linea p-3">
                      <div className="flex items-center justify-between gap-2"><strong className="text-tinta">{nombre(a.paradaId)}</strong><NivelBadge nivel={a.nivel === 'CRITICA' ? 'CRITICA' : 'ALTA'} pct={a.ocupacionPct} /></div>
                      <p className="mt-1 text-sm text-pizarra">{a.mensaje.replace(/^\[(SIM|SOAP)\]\s*/, '')}</p>
                      {puedeEditar && <Button size="sm" variant="ghost" className="mt-1 -ml-3" onClick={() => atender(a)}>Marcar como atendida</Button>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>}
        </div>
      </div>
    </div>
  )
}

function Indicador({ icon: Icon, valor, texto }) {
  return (
    <div className="bg-white p-5">
      <Icon className="size-5 text-quito-rojo" />
      <div className="display mt-2 text-3xl font-extrabold tabular text-quito-azul">{valor}</div>
      <div className="text-sm text-pizarra">{texto}</div>
    </div>
  )
}
