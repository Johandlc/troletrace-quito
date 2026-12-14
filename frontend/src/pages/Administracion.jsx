// Administración: CRUD de TODAS las tablas de PostgreSQL. MUI se usa sólo para la grilla (DataGrid);
// el formulario y las confirmaciones son de Mantine, igual que el resto de la app.
// Sólo el rol ADMIN entra aquí (el backend lo exige en cada endpoint).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { DataGrid, GridActionsCellItem } from '@mui/x-data-grid'
import { Modal, TextInput, NumberInput, Select, Switch, PasswordInput } from '@mantine/core'
import { Pencil, Trash2, Plus, Upload } from 'lucide-react'
import { ImportarCsv } from '@/components/ImportarCsv'
import { useStore } from '@/store'
import { api } from '@/api'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'

const fecha = (v) => (v ? new Date(v).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', dateStyle: 'short', timeStyle: 'short' }) : '')

// Definición de cada tabla: campos del formulario y columnas de la grilla.
// tipo: texto | numero | entero | bool | opciones | parada | ruta | hora | fecha | fechahora | clave
function tablas(paradas, rutas) {
  const P = paradas.map((p) => ({ value: p.id, label: p.nombre }))
  const R = rutas.map((r) => ({ value: r.id, label: `${r.codigo} ${r.nombre}` }))
  return {
    paradas: { titulo: 'Paradas', campos: [
      ['codigo', 'Código', 'texto', true], ['nombre', 'Nombre', 'texto', true], ['tipo', 'Tipo', 'opciones', true, ['TERMINAL', 'ESTACION', 'PARADA']],
      ['orden', 'Orden (1 = El Labrador)', 'entero', true], ['latitud', 'Latitud', 'numero', true], ['longitud', 'Longitud', 'numero', true],
      ['kmDesdeLabrador', 'Km desde El Labrador', 'numero'], ['capacidad', 'Capacidad (personas)', 'entero', true],
      ['sector', 'Sector', 'opciones', true, ['NORTE', 'CENTRO', 'SUR']], ['conexiones', 'Conexiones', 'texto'], ['activa', 'Activa', 'bool'],
    ] },
    rutas: { titulo: 'Rutas', campos: [
      ['codigo', 'Código', 'texto', true], ['nombre', 'Nombre', 'texto', true], ['descripcion', 'Descripción', 'texto'],
      ['paradaOrigenId', 'Parada de origen', 'parada', true, P], ['paradaDestinoId', 'Parada de destino', 'parada', true, P],
      ['color', 'Color (#RRGGBB)', 'texto'], ['frecuenciaMin', 'Frecuencia (min)', 'entero', true], ['horaInicio', 'Hora de inicio', 'hora', true],
      ['horaFin', 'Hora de fin', 'hora', true], ['velocidadKmh', 'Velocidad (km/h)', 'numero'], ['activa', 'Activa', 'bool'],
    ] },
    unidades: { titulo: 'Unidades', campos: [
      ['codigo', 'Código', 'texto', true], ['modelo', 'Modelo', 'texto', true], ['capacidad', 'Capacidad', 'entero', true],
      ['estado', 'Estado', 'opciones', true, ['OPERATIVA', 'MANTENIMIENTO', 'FUERA_SERVICIO']], ['rutaId', 'Ruta', 'ruta', false, R],
      ['paradaActualId', 'Parada actual', 'parada', false, P], ['ocupacion', 'Ocupación (personas)', 'entero'], ['anio', 'Año', 'entero'],
    ] },
    afluencias: { titulo: 'Afluencia', paginada: true, campos: [
      ['paradaId', 'Parada', 'parada', true, P], ['registradoEn', 'Fecha y hora', 'fechahora'], ['personasEspera', 'Personas esperando', 'entero', true],
      ['ingresos', 'Ingresos', 'entero'], ['salidas', 'Salidas', 'entero'], ['sentido', 'Sentido', 'opciones', false, ['SN', 'NS']],
      ['fuente', 'Fuente', 'opciones', false, ['MANUAL', 'SOAP', 'API_EXTERNA', 'SIMULACION', 'MODELO']], ['cargaId', 'Carga SOAP', 'entero', false, null, true],
    ] },
    alertas: { titulo: 'Alertas', campos: [
      ['paradaId', 'Parada', 'parada', true, P], ['nivel', 'Nivel', 'opciones', true, ['INFO', 'MEDIA', 'ALTA', 'CRITICA']],
      ['mensaje', 'Mensaje', 'texto', true], ['ocupacionPct', 'Ocupación %', 'entero'], ['atendida', 'Atendida', 'bool'], ['cargaId', 'Carga SOAP', 'entero', false, null, true],
    ] },
    clima: { titulo: 'Clima', campos: [
      ['registradoEn', 'Fecha y hora', 'fechahora'], ['temperatura', 'Temperatura °C', 'numero'], ['precipitacion', 'Precipitación mm', 'numero'],
      ['probabilidadLluvia', 'Prob. lluvia %', 'entero'], ['codigoTiempo', 'Código WMO', 'entero'], ['descripcion', 'Descripción', 'texto'], ['fuente', 'Fuente', 'texto'],
    ] },
    simulaciones: { titulo: 'Simulaciones', campos: [
      ['nombre', 'Nombre', 'texto', true], ['cantidad', 'Cantidad', 'entero', true], ['semilla', 'Semilla', 'entero'], ['fechaBase', 'Fecha base', 'fecha'],
      ['factorLluvia', 'Factor lluvia', 'numero'], ['estado', 'Estado', 'opciones', false, ['PENDIENTE', 'COMPLETADA', 'FALLIDA']],
      ['registrosGenerados', 'Registros', 'entero'], ['duracionMs', 'Duración ms', 'entero'],
    ] },
    actividad: { titulo: 'Auditoría', campos: [
      ['fecha', 'Fecha', 'fechahora', false, null, true], ['texto', 'Texto', 'texto', true], ['tono', 'Tono', 'opciones', false, ['int', 'ext', 'danger', 'neutral']], ['usuario', 'Usuario', 'texto', false, null, true],
    ] },
    favoritas: { titulo: 'Favoritas', campos: [
      ['usuarioId', 'Usuario (id)', 'entero', true], ['paradaId', 'Parada', 'parada', true, P], ['alias', 'Alias', 'texto'],
    ] },
    avisos: { titulo: 'Avisos', campos: [
      ['usuarioId', 'Usuario (id)', 'entero', true], ['paradaId', 'Parada', 'parada', true, P], ['umbralPct', 'Avisar bajo (%)', 'entero', true],
      ['horaDesde', 'Desde (HH:mm)', 'texto'], ['horaHasta', 'Hasta (HH:mm)', 'texto'], ['activo', 'Activo', 'bool'], ['ultimoEnvio', 'Último envío', 'fechahora', false, null, true],
    ] },
    cargas: { titulo: 'Cargas SOAP', sinAlta: true, campos: [
      ['tipo', 'Origen', 'texto', false, null, true], ['solicitados', 'Registros', 'entero', false, null, true], ['guardados', 'Guardados', 'entero', false, null, true],
      ['rechazados', 'No guardados', 'entero', false, null, true], ['estado', 'Estado', 'texto', false, null, true], ['mensaje', 'Mensaje', 'texto'],
      ['iniciadoEn', 'Inicio', 'fechahora', false, null, true],
    ] },
    usuarios: { titulo: 'Usuarios', soloApi: true, campos: [
      ['username', 'Usuario', 'texto', true, null, 'edicion'], ['nombre', 'Nombre', 'texto', true], ['correo', 'Correo', 'texto'],
      ['rol', 'Rol', 'opciones', true, ['ADMIN', 'USUARIO']], ['activo', 'Activo', 'bool', false, null, 'alta'], ['password', 'Contraseña (8+, letra y número)', 'clave'],
    ] },
  }
}

function columnas(def, editar, borrar, puede) {
  const cols = [{ field: 'id', headerName: 'ID', width: 90 }]
  for (const [f, h, tipo, , opts] of def.campos) {
    if (tipo === 'clave') continue
    const c = { field: f, headerName: h, flex: 1, minWidth: 120 }
    if (tipo === 'bool') { c.type = 'boolean'; c.minWidth = 90; c.flex = 0.5 }
    if (tipo === 'numero' || tipo === 'entero') { c.type = 'number'; c.minWidth = 100; c.flex = 0.6 }
    if (tipo === 'fechahora') c.valueFormatter = (v) => fecha(v)
    if (tipo === 'parada' || tipo === 'ruta') c.valueFormatter = (v) => opts.find((o) => o.value === v)?.label ?? (v ?? '')
    cols.push(c)
  }
  if (puede) {
    cols.push({ field: 'acciones', type: 'actions', headerName: '', width: 90, getActions: (p) => [
      <GridActionsCellItem key="e" icon={<Pencil size={16} />} label="Editar" onClick={() => editar(p.row)} />,
      <GridActionsCellItem key="b" icon={<Trash2 size={16} color="#E4002B" />} label="Eliminar" onClick={() => borrar(p.row)} />,
    ] })
  }
  return cols
}

const aInput = (tipo, v) => {
  if (v == null) return ''
  if (tipo === 'fechahora') { const d = new Date(v - 5 * 3600000); return d.toISOString().slice(0, 16) }
  if (tipo === 'hora') return String(v).slice(0, 5)
  return v
}
const deInput = (tipo, v) => {
  if (v === '' || v == null) return null
  if (tipo === 'numero') return Number(v)
  if (tipo === 'entero' || tipo === 'parada' || tipo === 'ruta') return Math.round(Number(v))
  if (tipo === 'fechahora') return new Date(v + ':00-05:00').getTime()
  if (tipo === 'hora') return v.length === 5 ? v + ':00' : v
  return v
}

export default function Administracion() {
  const { paradas, rutas, modo, puedeEditar, esAdmin, avisar, refrescar, version } = useStore()
  const defs = useMemo(() => tablas(paradas, rutas), [paradas, rutas])
  const [tabla, setTabla] = useState('paradas')
  const [filas, setFilas] = useState([])
  const [total, setTotal] = useState(0)
  const [pag, setPag] = useState({ page: 0, pageSize: 25 })
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)
  const [dialogo, setDialogo] = useState(null) // { fila?, valores }
  const [importar, setImportar] = useState(false)
  const [porBorrar, setPorBorrar] = useState(null)
  const def = defs[tabla]
  const puede = puedeEditar && (tabla !== 'usuarios' || esAdmin)

  const cargar = useCallback(async () => {
    setCargando(true); setError(null)
    try {
      if (def.paginada) {
        const r = await api.listar(tabla, { pagina: pag.page, tamano: pag.pageSize })
        setFilas(r.contenido); setTotal(r.total)
      } else {
        const r = await api.listar(tabla)
        setFilas(r); setTotal(r.length)
      }
    } catch (e) { setFilas([]); setError(e.message) } finally { setCargando(false) }
  }, [tabla, pag, def])
  useEffect(() => { cargar() }, [cargar, version])

  const abrir = (fila) => {
    const valores = {}
    for (const [f, , tipo] of def.campos) valores[f] = fila ? aInput(tipo, fila[f]) : (tipo === 'bool' ? f !== 'atendida' : '')
    setDialogo({ fila, valores })
  }
  const guardar = async () => {
    const { fila, valores } = dialogo
    const cuerpo = {}
    for (const [f, , tipo, , , soloLectura] of def.campos) {
      if (soloLectura === true || (soloLectura === 'edicion' && fila) || (soloLectura === 'alta' && !fila)) continue
      cuerpo[f] = deInput(tipo, valores[f])
    }
    try {
      if (fila) await api.actualizar(tabla, fila.id, cuerpo)
      else await api.crear(tabla, cuerpo)
      avisar(fila ? 'Cambios guardados' : 'Registro creado')
      setDialogo(null)
      if (['paradas', 'rutas'].includes(tabla)) await refrescar(); else cargar()
    } catch (e) { avisar(e.message, 'error') }
  }
  const borrar = (fila) => setPorBorrar(fila)
  const confirmarBorrado = async () => {
    const fila = porBorrar
    setPorBorrar(null)
    try {
      await api.eliminar(tabla, fila.id)
      avisar('Registro eliminado')
      if (['paradas', 'rutas'].includes(tabla)) await refrescar(); else cargar()
    } catch (e) { avisar(e.message, 'error') }
  }

  const visibles = Object.entries(defs).filter(([, d]) => !d.soloApi || modo === 'api')
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold text-quito-azul">Administración de datos</h1>
          <p className="mt-2 max-w-[70ch] text-pizarra">Crear, consultar, editar y eliminar registros de cada tabla de la base troletrace. {modo === 'local' && 'Estás en modo local: los cambios se pierden al recargar.'}</p>
        </div>
        <div className="flex gap-2">
          {puede && tabla === 'afluencias' && <Button variant="outline" onClick={() => setImportar(true)}><Upload />Importar CSV</Button>}
          {puede && !def.sinAlta && <Button variant="rojo" onClick={() => abrir(null)}><Plus />Nuevo registro</Button>}
        </div>
        <ImportarCsv abierto={importar} onCerrar={() => setImportar(false)} />
      </div>
      <Tabs value={tabla} onValueChange={(v) => { setTabla(v); setPag({ page: 0, pageSize: 25 }) }} className="mt-6">
        <TabsList>{visibles.map(([k, d]) => <TabsTrigger key={k} value={k}>{d.titulo}</TabsTrigger>)}</TabsList>
      </Tabs>
      {!puedeEditar && <p className="mt-3 rounded-xl bg-cielo/60 px-4 py-3 text-sm text-tinta">Sólo el administrador puede crear, editar o eliminar.</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-[#FCDDE3] px-4 py-3 text-sm text-quito-rojo-600">{error}</p>}
      <div className="mt-4 rounded-[var(--radius)] border border-linea bg-white">
        <DataGrid
          rows={filas} columns={columnas(def, abrir, borrar, puede)} loading={cargando} autoHeight density="compact"
          rowCount={total} paginationMode={def.paginada ? 'server' : 'client'} paginationModel={pag} onPaginationModelChange={setPag}
          pageSizeOptions={[10, 25, 50, 100]} disableRowSelectionOnClick
          sx={{ border: 0, '& .MuiDataGrid-columnHeaders': { background: '#F6F8FC' }, '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 700 } }}
          localeText={{ noRowsLabel: 'Sin registros', paginationRowsPerPage: 'Filas por página', footerTotalRows: 'Total:' }}
        />
      </div>
      {def.paginada && <p className="mt-2 text-sm text-pizarra">{total.toLocaleString('es-EC')} registros de afluencia (paginados en el servidor).</p>}

      <Modal opened={!!dialogo} onClose={() => setDialogo(null)} size="lg" radius="lg" centered
        title={<span className="display text-xl font-extrabold text-quito-azul">{dialogo?.fila ? `Editar ${def.titulo.toLowerCase()} #${dialogo.fila.id}` : `Nuevo registro en ${def.titulo.toLowerCase()}`}</span>}>
        <form onSubmit={(e) => { e.preventDefault(); guardar() }}>
          <div className="grid gap-4 sm:grid-cols-2">
            {dialogo && def.campos.map(([f, h, tipo, req, opts, soloLectura]) => {
              const bloqueado = soloLectura === true || (soloLectura === 'edicion' && dialogo.fila)
              if (soloLectura === 'alta' && !dialogo.fila) return null
              const v = dialogo.valores[f]
              const set = (x) => setDialogo((d) => ({ ...d, valores: { ...d.valores, [f]: x } }))
              const requerido = req && !(tipo === 'clave' && dialogo.fila)
              const ancho = f === 'mensaje' || f === 'descripcion' || f === 'texto' ? 'sm:col-span-2' : ''
              if (tipo === 'bool') return <Switch key={f} className="self-end pb-2" checked={!!v} onChange={(e) => set(e.currentTarget.checked)} label={h} disabled={bloqueado} />
              if (tipo === 'opciones' || tipo === 'parada' || tipo === 'ruta') {
                const data = tipo === 'opciones' ? opts : opts.map((o) => ({ value: String(o.value), label: o.label }))
                return <Select key={f} className={ancho} label={h} required={requerido} disabled={bloqueado} searchable={tipo !== 'opciones'} data={data}
                  value={v === '' || v == null ? null : String(v)} onChange={(x) => set(x ?? '')} />
              }
              if (tipo === 'numero' || tipo === 'entero') return <NumberInput key={f} className={ancho} label={h} required={requerido} disabled={bloqueado} value={v ?? ''} onChange={(x) => set(x)} decimalScale={tipo === 'entero' ? 0 : 6} decimalSeparator="." />
              if (tipo === 'clave') return <PasswordInput key={f} className={ancho} label={h} required={requerido} value={v ?? ''} onChange={(e) => set(e.currentTarget.value)} autoComplete="new-password" />
              const tipoHtml = tipo === 'fechahora' ? 'datetime-local' : tipo === 'fecha' ? 'date' : tipo === 'hora' ? 'time' : 'text'
              return <TextInput key={f} className={ancho} label={h} required={requerido} disabled={bloqueado} type={tipoHtml} value={v ?? ''} onChange={(e) => set(e.currentTarget.value)} />
            })}
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogo(null)}>Cancelar</Button>
            <Button type="submit">{dialogo?.fila ? 'Guardar cambios' : 'Crear registro'}</Button>
          </div>
        </form>
      </Modal>

      <Modal opened={!!porBorrar} onClose={() => setPorBorrar(null)} centered radius="lg" size="sm" title={<span className="font-bold text-tinta">¿Eliminar el registro #{porBorrar?.id}?</span>}>
        <p className="text-sm text-pizarra">Se borrará de la tabla {def.titulo.toLowerCase()} en PostgreSQL. No se puede deshacer.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setPorBorrar(null)}>Cancelar</Button>
          <Button variant="rojo" onClick={confirmarBorrado}><Trash2 />Eliminar</Button>
        </div>
      </Modal>
    </div>
  )
}
