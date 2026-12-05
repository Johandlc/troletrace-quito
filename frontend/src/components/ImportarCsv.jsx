// Importar conteos reales desde un CSV (por ejemplo, el que entregue la Empresa de Pasajeros o una hoja de conteo).
// Columnas: codigo (TR-xx) o parada (nombre), fecha_hora (2026-12-03 07:15), personas, y opcionales ingresos, salidas, sentido.
import { useMemo, useRef, useState } from 'react'
import { Modal, Progress } from '@mantine/core'
import { Upload, FileSpreadsheet, Download, AlertTriangle, Check } from 'lucide-react'
import { useStore } from '@/store'
import { api } from '@/api'
import { Button } from '@/components/ui/button'
import { partirCsv } from '@/lib/csv'

const EJEMPLO = 'codigo,fecha_hora,personas,sentido\nTR-28,2026-12-03 07:15,142,SN\nTR-14,2026-12-03 07:20,96,NS\n'
const normal = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function ImportarCsv({ abierto, onCerrar }) {
  const { paradas, avisar, refrescar } = useStore()
  const [filas, setFilas] = useState(null)
  const [progreso, setProgreso] = useState(null)
  const archivo = useRef(null)

  const porCodigo = useMemo(() => {
    const m = new Map()
    paradas.forEach((p) => { m.set(normal(p.codigo), p); m.set(normal(p.nombre), p) })
    return m
  }, [paradas])

  const leer = async (f) => {
    const texto = await f.text()
    const [cab, ...datos] = partirCsv(texto)
    const idx = (...n) => cab.findIndex((c) => n.includes(normal(c)))
    const iP = idx('codigo', 'parada', 'estacion'); const iF = idx('fecha_hora', 'fecha', 'registrado_en', 'hora'); const iN = idx('personas', 'personas_espera', 'conteo')
    const iI = idx('ingresos', 'entradas'); const iS = idx('salidas'); const iSen = idx('sentido')
    if (iP < 0 || iN < 0) { avisar('El CSV necesita las columnas "codigo" (o "parada") y "personas"', 'error'); return }
    setFilas(datos.map((c, n) => {
      const parada = porCodigo.get(normal(c[iP] ?? ''))
      const fecha = iF >= 0 && c[iF] ? new Date(c[iF].replace(' ', 'T')) : new Date()
      const personas = Number(c[iN])
      const errores = []
      if (!parada) errores.push(`parada "${c[iP]}" no existe`)
      if (Number.isNaN(fecha.getTime())) errores.push('fecha inválida')
      if (!Number.isInteger(personas) || personas < 0 || personas > 5000) errores.push('personas debe ser un entero de 0 a 5000')
      const sentido = iSen >= 0 && ['SN', 'NS'].includes((c[iSen] ?? '').toUpperCase()) ? c[iSen].toUpperCase() : undefined
      return { linea: n + 2, parada, errores, dato: { paradaId: parada?.id, registradoEn: fecha.getTime(), personasEspera: personas, ingresos: iI >= 0 ? Number(c[iI]) || 0 : undefined, salidas: iS >= 0 ? Number(c[iS]) || 0 : undefined, sentido, fuente: 'MANUAL' } }
    }))
  }

  const validas = filas?.filter((f) => !f.errores.length) ?? []
  const importar = async () => {
    setProgreso(0)
    let ok = 0; let i = 0
    const trabajar = async () => { // 6 peticiones a la vez
      while (i < validas.length) {
        const f = validas[i++]
        try { await api.crear('afluencias', f.dato); ok++ } catch { /* se informa al final */ }
        setProgreso(Math.round(((ok + (i - ok)) / validas.length) * 100))
      }
    }
    await Promise.all(Array.from({ length: 6 }, trabajar))
    avisar(`${ok} de ${validas.length} conteos importados`, ok === validas.length ? 'ok' : 'error')
    refrescar(); setProgreso(null); setFilas(null); onCerrar()
  }

  const descargarEjemplo = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([EJEMPLO], { type: 'text/csv' })); a.download = 'conteos-ejemplo.csv'; a.click()
  }

  return (
    <Modal opened={abierto} onClose={() => { setFilas(null); onCerrar() }} title={<span className="text-lg font-bold text-quito-azul">Importar conteos desde CSV</span>} size="lg" radius="lg" centered>
      {!filas && (
        <div>
          <button onClick={() => archivo.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-linea px-6 py-10 text-center hover:border-quito-azul-500 hover:bg-cielo/30"
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) leer(f) }}>
            <Upload className="size-8 text-quito-azul" />
            <span className="font-semibold text-tinta">Arrastra el archivo aquí o tócalo para elegirlo</span>
            <span className="text-sm text-pizarra">Columnas: codigo (TR-28) o parada, fecha_hora, personas. Opcionales: ingresos, salidas, sentido (SN/NS).</span>
          </button>
          <input ref={archivo} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files[0] && leer(e.target.files[0])} />
          <button onClick={descargarEjemplo} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-quito-azul-500 hover:underline"><Download className="size-4" />Descargar un CSV de ejemplo</button>
        </div>
      )}
      {filas && (
        <div>
          <p className="flex items-center gap-2 text-sm"><FileSpreadsheet className="size-4 text-quito-azul" /><strong>{validas.length}</strong> filas listas{filas.length > validas.length && <span className="text-quito-rojo-600">, {filas.length - validas.length} con errores (se omiten)</span>}</p>
          <ul className="mt-3 max-h-72 divide-y divide-linea overflow-y-auto rounded-xl border border-linea text-sm">
            {filas.slice(0, 200).map((f) => (
              <li key={f.linea} className="flex items-center gap-3 px-3 py-2">
                {f.errores.length ? <AlertTriangle className="size-4 shrink-0 text-quito-rojo" /> : <Check className="size-4 shrink-0 text-[#2E8B57]" />}
                <span className="w-10 shrink-0 tabular text-pizarra">#{f.linea}</span>
                <span className="min-w-0 flex-1 truncate">{f.parada?.nombre ?? '—'} · {new Date(f.dato.registradoEn).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</span>
                {f.errores.length ? <span className="text-xs text-quito-rojo-600">{f.errores.join(', ')}</span> : <span className="tabular font-semibold">{f.dato.personasEspera}</span>}
              </li>
            ))}
          </ul>
          {progreso != null && <Progress className="mt-4" value={progreso} color="quito" animated />}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setFilas(null)} disabled={progreso != null}>Elegir otro archivo</Button>
            <Button onClick={importar} disabled={!validas.length || progreso != null}>Importar {validas.length} conteos</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
