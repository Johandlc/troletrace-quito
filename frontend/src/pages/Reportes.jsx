// Reportes (sólo ADMIN): afluencia agregada por parada, por hora y por fuente en un rango de fechas,
// calculada en PostgreSQL y exportable a Excel (.xlsx) o PDF.
import { useEffect, useMemo, useState } from 'react'
import { Select } from '@mantine/core'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FileSpreadsheet, FileText, CalendarRange, Database } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { colorPct } from '@/lib/colores'

const hoy = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10) // fecha de Quito
const haceDias = (n) => new Date(Date.now() - 5 * 3600_000 - n * 86400_000).toISOString().slice(0, 10)
const RANGOS = [['Hoy', 0], ['7 días', 6], ['30 días', 29]]
const FUENTES = [{ value: '', label: 'Todas las fuentes' }, { value: 'MANUAL', label: 'Conteo manual' }, { value: 'SOAP', label: 'SOAP' }, { value: 'API_EXTERNA', label: 'Sensores (API)' }, { value: 'SIMULACION', label: 'Simulación' }, { value: 'MODELO', label: 'Modelo de demanda (prueba de estrés)' }]
const nombreFuente = (f) => FUENTES.find((x) => x.value === f)?.label ?? f

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida').refine((v) => !Number.isNaN(new Date(v).getTime()), 'Fecha imposible')
const esquemaFiltro = z.object({ desde: fecha, hasta: fecha, fuente: z.string() })
  .refine((d) => d.hasta >= d.desde, { path: ['hasta'], message: 'Debe ser igual o posterior a "desde"' })
  .refine((d) => (new Date(d.hasta) - new Date(d.desde)) / 86400000 <= 370, { path: ['hasta'], message: 'El rango máximo es un año' })

export default function Reportes() {
  const { avisar, version } = useStore()
  // filtros como formulario reactivo (React Hook Form + Zod) con validación cruzada del rango de fechas
  const { register, setValue, watch, formState: { errors, isValid } } = useForm({
    resolver: zodResolver(esquemaFiltro), mode: 'onChange', defaultValues: { desde: haceDias(6), hasta: hoy(), fuente: '' },
  })
  const { desde, hasta, fuente } = watch()
  const setDesde = (v) => setValue('desde', v, { shouldValidate: true })
  const setHasta = (v) => setValue('hasta', v, { shouldValidate: true })
  const setFuente = (v) => setValue('fuente', v, { shouldValidate: true })
  const [rep, setRep] = useState(null)
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (!isValid) return
    let vivo = true
    setCargando(true)
    api.reporte(desde, hasta, fuente || undefined).then((r) => vivo && setRep(r)).catch((e) => vivo && avisar(e.message, 'error')).finally(() => vivo && setCargando(false))
    return () => { vivo = false }
  }, [desde, hasta, fuente, version, avisar, isValid])

  const maxHora = useMemo(() => Math.max(1, ...(rep?.porHora ?? []).map((h) => h.promedioPersonas)), [rep])
  const titulo = `Afluencia del Trolebús de Quito, ${desde} a ${hasta}${fuente ? ` (${nombreFuente(fuente)})` : ''}`
  const archivo = `troletrace-afluencia-${desde}-a-${hasta}${fuente ? `-${fuente.toLowerCase()}` : ''}`

  const excel = async () => {
    const { default: ExcelJS } = await import('exceljs')
    const wb = new ExcelJS.Workbook()
    wb.creator = 'TroleTrace'
    const encabezado = (ws, cols) => {
      ws.columns = cols
      ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00205B' } }
      ws.views = [{ state: 'frozen', ySplit: 1 }]
    }
    const p = wb.addWorksheet('Por parada')
    encabezado(p, [{ header: 'Código', key: 'codigo', width: 9 }, { header: 'Parada', key: 'nombre', width: 26 }, { header: 'Registros', key: 'registros', width: 11 },
      { header: 'Promedio de personas', key: 'promedio', width: 20 }, { header: 'Máximo', key: 'maximo', width: 10 }, { header: 'Ocupación media %', key: 'ocupacionMediaPct', width: 18 }, { header: 'Alertas', key: 'alertas', width: 9 }])
    rep.porParada.forEach((f) => p.addRow(f))
    const h = wb.addWorksheet('Por hora')
    encabezado(h, [{ header: 'Hora', key: 'hora', width: 8 }, { header: 'Promedio de personas por parada', key: 'promedioPersonas', width: 30 }, { header: 'Registros', key: 'registros', width: 11 }])
    rep.porHora.forEach((f) => h.addRow({ ...f, hora: `${String(f.hora).padStart(2, '0')}:00` }))
    const fu = wb.addWorksheet('Por fuente')
    encabezado(fu, [{ header: 'Fuente', key: 'fuente', width: 18 }, { header: 'Registros', key: 'registros', width: 11 }])
    rep.porFuente.forEach((f) => fu.addRow({ fuente: nombreFuente(f.fuente), registros: f.registros }))
    const buf = await wb.xlsx.writeBuffer()
    descargar(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${archivo}.xlsx`)
  }

  const pdf = async () => {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
    const doc = new jsPDF({ unit: 'pt', format: 'a4' })
    doc.setFillColor(0, 32, 91); doc.rect(0, 0, 595, 64, 'F')
    doc.setFillColor(228, 0, 43); doc.rect(0, 64, 595, 4, 'F')
    doc.setTextColor(255); doc.setFontSize(18); doc.text('TroleTrace', 40, 30)
    doc.setFontSize(10); doc.text(titulo, 40, 48)
    doc.setTextColor(14, 26, 56); doc.setFontSize(11)
    doc.text(`${rep.registros.toLocaleString('es-EC')} registros de afluencia · ${rep.alertas} alertas · generado el ${new Date().toLocaleString('es-EC')}`, 40, 92)
    autoTable(doc, {
      startY: 108, headStyles: { fillColor: [0, 32, 91] }, styles: { fontSize: 8.5 }, alternateRowStyles: { fillColor: [246, 248, 252] },
      head: [['Código', 'Parada', 'Registros', 'Promedio', 'Máximo', 'Ocupación media', 'Alertas']],
      body: rep.porParada.map((f) => [f.codigo, f.nombre, f.registros, f.promedio, f.maximo, `${f.ocupacionMediaPct} %`, f.alertas]),
    })
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 20, headStyles: { fillColor: [0, 32, 91] }, styles: { fontSize: 8.5 }, tableWidth: 250,
      head: [['Hora', 'Promedio por parada', 'Registros']],
      body: rep.porHora.map((f) => [`${String(f.hora).padStart(2, '0')}:00`, f.promedioPersonas, f.registros]),
    })
    doc.save(`${archivo}.pdf`)
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold text-quito-azul">Reportes</h1>
          <p className="mt-2 max-w-[65ch] text-pizarra">Afluencia agregada por parada, por hora y por fuente, calculada en PostgreSQL. Descárgala en Excel para analizarla o en PDF para entregarla.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={excel} disabled={!rep?.registros}><FileSpreadsheet />Excel</Button>
          <Button variant="rojo" onClick={pdf} disabled={!rep?.registros}><FileText />PDF</Button>
        </div>
      </div>

      <Card className="mt-6 flex flex-wrap items-end gap-4 p-4">
        <div className="flex gap-1.5">
          {RANGOS.map(([t, n]) => (
            <button key={t} onClick={() => { setDesde(haceDias(n)); setHasta(hoy()) }} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${desde === haceDias(n) && hasta === hoy() ? 'border-quito-azul bg-quito-azul text-white' : 'border-linea text-pizarra hover:bg-cielo/50'}`}>{t}</button>
          ))}
        </div>
        <label className="text-sm font-semibold text-tinta"><span className="flex items-center gap-1"><CalendarRange className="size-4" />Desde</span>
          <input type="date" {...register('desde')} aria-invalid={!!errors.desde} className="mt-1 block rounded-lg border border-linea bg-transparent px-3 py-1.5" />
          {errors.desde && <span className="mt-1 block text-xs font-normal text-quito-rojo-600">{errors.desde.message}</span>}</label>
        <label className="text-sm font-semibold text-tinta">Hasta
          <input type="date" {...register('hasta')} aria-invalid={!!errors.hasta} className="mt-1 block rounded-lg border border-linea bg-transparent px-3 py-1.5" />
          {errors.hasta && <span className="mt-1 block text-xs font-normal text-quito-rojo-600">{errors.hasta.message}</span>}</label>
        <Select className="min-w-[200px]" label="Fuente" data={FUENTES} value={fuente} onChange={(v) => setFuente(v ?? '')} allowDeselect={false} />
      </Card>

      {rep && (
        <div className={`mt-6 transition-opacity ${cargando ? 'opacity-50' : ''}`}>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius)] border border-linea bg-linea md:grid-cols-4">
            <Cifra valor={rep.registros.toLocaleString('es-EC')} texto="registros de afluencia" />
            <Cifra valor={rep.alertas} texto="alertas de congestión" />
            <Cifra valor={[...rep.porParada].sort((a, b) => b.promedio - a.promedio)[0]?.nombre ?? '—'} texto="parada con más gente en promedio" />
            <Cifra valor={rep.porHora.length ? `${String([...rep.porHora].sort((a, b) => b.promedioPersonas - a.promedioPersonas)[0].hora).padStart(2, '0')}:00` : '—'} texto="hora más cargada" />
          </div>

          {!rep.registros && <p className="mt-6 rounded-[var(--radius)] border border-dashed border-linea bg-white p-6 text-center text-pizarra"><Database className="mx-auto mb-2 size-6" />No hay registros en ese rango. Prueba con otras fechas o ejecuta una simulación.</p>}

          {!!rep.registros && (
            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <Card className="overflow-hidden">
                <div className="max-h-[560px] overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-papel text-left text-pizarra"><tr>{['Parada', 'Registros', 'Promedio', 'Máximo', 'Ocupación media', 'Alertas'].map((t) => <th key={t} className="px-3 py-2 font-semibold">{t}</th>)}</tr></thead>
                    <tbody className="divide-y divide-linea">
                      {rep.porParada.map((f) => (
                        <tr key={f.paradaId}>
                          <td className="px-3 py-2"><span className="font-semibold text-tinta">{f.nombre}</span> <span className="text-xs text-pizarra">{f.codigo}</span></td>
                          <td className="px-3 py-2 tabular">{f.registros.toLocaleString('es-EC')}</td>
                          <td className="px-3 py-2 tabular">{f.promedio}</td>
                          <td className="px-3 py-2 tabular">{f.maximo}</td>
                          <td className="whitespace-nowrap px-3 py-2"><div className="flex items-center gap-2"><div className="h-1.5 w-16 overflow-hidden rounded-full bg-cielo"><div className="h-full rounded-full" style={{ width: `${Math.min(100, f.ocupacionMediaPct)}%`, background: colorPct(f.ocupacionMediaPct) }} /></div><span className="tabular">{f.ocupacionMediaPct} %</span></div></td>
                          <td className="px-3 py-2 tabular">{f.alertas}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
              <div className="flex flex-col gap-6">
                <Card className="p-5">
                  <h2 className="font-bold text-tinta">Promedio por hora</h2>
                  <div className="mt-4 flex h-44 items-end gap-1" role="img" aria-label="Personas esperando en promedio por hora">
                    {rep.porHora.map((h) => (
                      <div key={h.hora} className="group relative flex flex-1 flex-col items-center justify-end" style={{ height: '100%' }}>
                        <div className="w-full rounded-t bg-quito-azul-500" style={{ height: `${(h.promedioPersonas / maxHora) * 100}%` }} />
                        <span className="pointer-events-none absolute -top-6 hidden whitespace-nowrap rounded bg-tinta px-1.5 py-0.5 text-[11px] text-white group-hover:block">{h.promedioPersonas}</span>
                        <span className="mt-1 text-[10px] tabular text-pizarra">{h.hora}</span>
                      </div>
                    ))}
                  </div>
                </Card>
                <Card className="p-5">
                  <h2 className="font-bold text-tinta">De dónde vienen los datos</h2>
                  <ul className="mt-3 flex flex-col gap-2">
                    {rep.porFuente.map((f) => (
                      <li key={f.fuente} className="text-sm">
                        <div className="flex justify-between"><span className="text-tinta">{nombreFuente(f.fuente)}</span><span className="tabular text-pizarra">{f.registros.toLocaleString('es-EC')}</span></div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cielo"><div className="h-full rounded-full bg-quito-rojo" style={{ width: `${(f.registros / rep.registros) * 100}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Cifra({ valor, texto }) {
  return <div className="bg-white p-4"><div className="display truncate text-2xl font-extrabold text-quito-azul">{valor}</div><div className="text-sm text-pizarra">{texto}</div></div>
}

function descargar(blob, nombre) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nombre
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
