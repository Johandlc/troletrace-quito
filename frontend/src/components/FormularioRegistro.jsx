// Formulario reactivo de Administración (React Hook Form + Zod) para cualquier tabla.
//  · El esquema Zod se arma con la definición de campos de la tabla y reglas del dominio (códigos TR-01 / C1 / TB-001,
//    coordenadas de Quito, capacidad, tarifa con 2 decimales…).
//  · Validaciones cruzadas: la ruta termina después de empezar y su origen ≠ destino; la ocupación de una unidad no
//    supera su capacidad; personas esperando ≤ doble de la capacidad de la parada elegida; franja del aviso coherente.
//  · Select dependiente (relación 1:N ruta → unidades): la "parada actual" de una unidad sólo ofrece paradas de su ruta.
//  · Mensaje debajo de cada campo y "Guardar" deshabilitado mientras haya errores. Los 400 del back caen en el campo.
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { NumberInput, PasswordInput, Select, Switch, TextInput } from '@mantine/core'
import { AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { aMinutos, erroresDelServidor } from '@/lib/formularios'

const vacio = (v) => v === '' || v === null || v === undefined
const num = (v) => (vacio(v) ? undefined : Number(v))

/** Reglas por campo propias del dominio (además de obligatorio / tipo). */
const REGLAS = {
  paradas: {
    codigo: (s) => s.regex(/^TR-\d{2,3}$/, 'Formato TR-01'),
    latitud: (n) => n.min(-0.45, 'Fuera de Quito (−0.45 a 0.05)').max(0.05, 'Fuera de Quito (−0.45 a 0.05)'),
    longitud: (n) => n.min(-78.7, 'Fuera de Quito (−78.70 a −78.30)').max(-78.3, 'Fuera de Quito (−78.70 a −78.30)'),
    capacidad: (n) => n.int('Entero').min(10, 'Mínimo 10').max(5000, 'Máximo 5 000'),
    orden: (n) => n.int('Entero').min(1, 'Desde 1'),
    kmDesdeLabrador: (n) => n.min(0, 'No puede ser negativo').max(40, 'Máximo 40 km'),
  },
  rutas: {
    codigo: (s) => s.regex(/^C\d{1,2}$/, 'Formato C1'),
    color: (s) => s.regex(/^#[0-9A-Fa-f]{6}$/, 'Color #RRGGBB'),
    frecuenciaMin: (n) => n.int('Entero').min(1, 'Mínimo 1 minuto').max(120, 'Máximo 120'),
    velocidadKmh: (n) => n.min(5, 'Mínimo 5').max(60, 'Máximo 60'),
    tarifa: (n) => n.min(0, 'No puede ser negativa').max(10, 'Máximo USD 10').refine((v) => Math.round(v * 100) === v * 100, 'Máximo 2 decimales'),
  },
  unidades: {
    codigo: (s) => s.regex(/^TB-\d{3}$/, 'Formato TB-001'),
    capacidad: (n) => n.int('Entero').min(20, 'Mínimo 20').max(300, 'Máximo 300'),
    ocupacion: (n) => n.int('Entero').min(0, 'No puede ser negativa'),
    anio: (n) => n.int('Entero').min(2000, 'Desde 2000').max(new Date().getFullYear() + 1, 'Año futuro'),
  },
  afluencias: {
    personasEspera: (n) => n.int('Entero').min(0, 'No puede ser negativo').max(5000, 'Máximo 5 000'),
    ingresos: (n) => n.int('Entero').min(0, 'No puede ser negativo').max(5000, 'Máximo 5 000'),
    salidas: (n) => n.int('Entero').min(0, 'No puede ser negativo').max(5000, 'Máximo 5 000'),
  },
  alertas: { ocupacionPct: (n) => n.int('Entero').min(0, 'Mínimo 0').max(500, 'Máximo 500') },
  avisos: { umbralPct: (n) => n.int('Entero').min(10, 'Mínimo 10 %').max(90, 'Máximo 90 %') },
  simulaciones: { cantidad: (n) => n.int('Entero').min(1, 'Mínimo 1').max(200000, 'Máximo 200 000'), factorLluvia: (n) => n.min(0.5, 'Mínimo 0,5').max(2, 'Máximo 2') },
  clima: { probabilidadLluvia: (n) => n.int('Entero').min(0, '0 a 100').max(100, '0 a 100'), temperatura: (n) => n.min(-10, 'Fuera de rango').max(40, 'Fuera de rango') },
  usuarios: {
    username: (s) => s.regex(/^[A-Za-z0-9._-]{3,40}$/, '3 a 40 letras, números, punto o guion'),
    correo: (s) => s.email('Correo inválido'),
  },
}

function esquemaDe(tabla, campos, esEdicion, paradas) {
  const forma = {}
  const reglas = REGLAS[tabla] ?? {}
  for (const [f, , tipo, req, , soloLectura] of campos) {
    if (soloLectura === true || (soloLectura === 'edicion' && esEdicion)) { forma[f] = z.any(); continue }
    if (soloLectura === 'alta' && !esEdicion) { forma[f] = z.any(); continue }
    const extra = reglas[f]
    let s
    if (tipo === 'bool') s = z.boolean()
    else if (tipo === 'numero' || tipo === 'entero') {
      let n = z.number({ error: 'Escribe un número' })
      if (tipo === 'entero') n = n.int('Debe ser entero')
      if (extra) n = extra(n)
      s = req ? z.preprocess(num, n) : z.preprocess(num, n.optional())
    } else if (tipo === 'clave') {
      const fuerte = z.string().min(8, '8 caracteres o más').regex(/[A-Za-z]/, 'Al menos una letra').regex(/\d/, 'Al menos un número')
      s = esEdicion ? z.union([z.literal(''), fuerte]) : fuerte
    } else if (tipo === 'hora') {
      const h = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida (HH:mm)')
      s = req ? h : z.union([z.literal(''), h])
    } else if (tipo === 'fechahora') {
      const d = z.string().refine((v) => !Number.isNaN(new Date(v).getTime()), 'Fecha inválida')
        .refine((v) => new Date(v + ':00-05:00').getTime() <= Date.now() + 300000, 'No puede estar en el futuro')
      s = req ? d : z.union([z.literal(''), d])
    } else {
      const t = extra ? extra(z.string().trim()) : z.string().trim()
      const base = req ? z.string().trim().min(1, 'Obligatorio').pipe(t) : z.union([z.literal(''), t])
      s = z.preprocess((v) => (v === null || v === undefined ? '' : String(v)), base) // selects guardan ids como texto
    }
    forma[f] = s
  }
  let esquema = z.object(forma)
  // validaciones cruzadas
  if (tabla === 'rutas') {
    esquema = esquema
      .refine((d) => !d.horaInicio || !d.horaFin || aMinutos(d.horaFin) > aMinutos(d.horaInicio), { path: ['horaFin'], message: 'Debe ser después de la hora de inicio' })
      .refine((d) => !d.paradaOrigenId || d.paradaOrigenId !== d.paradaDestinoId, { path: ['paradaDestinoId'], message: 'Debe ser distinta del origen' })
  }
  if (tabla === 'unidades') {
    esquema = esquema.refine((d) => vacio(d.ocupacion) || vacio(d.capacidad) || Number(d.ocupacion) <= Number(d.capacidad), { path: ['ocupacion'], message: 'No puede superar la capacidad' })
  }
  if (tabla === 'afluencias') {
    esquema = esquema.refine((d) => {
      const p = paradas.find((x) => String(x.id) === String(d.paradaId))
      return !p || vacio(d.personasEspera) || Number(d.personasEspera) <= p.capacidad * 2
    }, { path: ['personasEspera'], message: 'Más del doble de la capacidad de la parada' })
  }
  if (tabla === 'avisos') {
    esquema = esquema.refine((d) => !d.horaDesde || !d.horaHasta || aMinutos(d.horaHasta) > aMinutos(d.horaDesde), { path: ['horaHasta'], message: 'Debe ser después de "desde"' })
  }
  return esquema
}

/** Paradas que recorre una ruta (entre su origen y su destino, por orden en el corredor). */
export function paradasDeRuta(ruta, paradas) {
  if (!ruta) return paradas
  const o = paradas.find((p) => p.id === ruta.paradaOrigenId)?.orden
  const d = paradas.find((p) => p.id === ruta.paradaDestinoId)?.orden
  if (o == null || d == null) return paradas
  const [a, b] = o < d ? [o, d] : [d, o]
  return paradas.filter((p) => p.orden >= a && p.orden <= b)
}

export default function FormularioRegistro({ tabla, def, fila, valores, paradas, rutas, onGuardar, onCancelar }) {
  const esEdicion = !!fila
  const esquema = useMemo(() => esquemaDe(tabla, def.campos, esEdicion, paradas), [tabla, def, esEdicion, paradas])
  const { control, handleSubmit, watch, setValue, setError, getValues, formState: { errors, isSubmitting, isValid } } = useForm({
    resolver: zodResolver(esquema), mode: 'onChange', defaultValues: valores,
  })
  const [errorGeneral, setErrorGeneral] = useState(null)

  // select dependiente: al cambiar la ruta de una unidad, la parada actual debe ser una de esa ruta
  const rutaId = watch('rutaId')
  const ruta = rutas.find((r) => String(r.id) === String(rutaId))
  const paradasRuta = useMemo(() => paradasDeRuta(ruta, paradas), [ruta, paradas])
  useEffect(() => {
    if (tabla !== 'unidades') return
    const actual = getValues('paradaActualId')
    if (actual && !paradasRuta.some((p) => String(p.id) === String(actual))) setValue('paradaActualId', '', { shouldValidate: true })
  }, [tabla, paradasRuta, getValues, setValue])

  const enviar = async (datos) => {
    setErrorGeneral(null)
    try {
      await onGuardar(datos)
    } catch (e) {
      if (!erroresDelServidor(e, setError)) setErrorGeneral(e.message)
    }
  }

  return (
    <form onSubmit={handleSubmit(enviar)} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {def.campos.map(([f, h, tipo, req, opts, soloLectura]) => {
          const bloqueado = soloLectura === true || (soloLectura === 'edicion' && esEdicion)
          if (soloLectura === 'alta' && !esEdicion) return null
          const requerido = req && !(tipo === 'clave' && esEdicion)
          const ancho = f === 'mensaje' || f === 'descripcion' || f === 'texto' ? 'sm:col-span-2' : ''
          const error = errors[f]?.message
          return (
            <Controller key={f} name={f} control={control} render={({ field }) => {
              if (tipo === 'bool') return <Switch className="self-end pb-2" checked={!!field.value} onChange={(e) => field.onChange(e.currentTarget.checked)} label={h} disabled={bloqueado} />
              if (tipo === 'opciones' || tipo === 'parada' || tipo === 'ruta') {
                let lista = tipo === 'opciones' ? opts : opts.map((o) => ({ value: String(o.value), label: o.label }))
                let descripcion
                if (tabla === 'unidades' && f === 'paradaActualId') {
                  lista = paradasRuta.map((p) => ({ value: String(p.id), label: p.nombre }))
                  descripcion = ruta ? `Paradas del circuito ${ruta.codigo}` : 'Elige primero la ruta'
                }
                return <Select className={ancho} label={h} withAsterisk={requerido} disabled={bloqueado} searchable={tipo !== 'opciones'} data={lista} description={descripcion}
                  value={vacio(field.value) ? null : String(field.value)} onChange={(x) => field.onChange(x ?? '')} onBlur={field.onBlur} error={error} />
              }
              if (tipo === 'numero' || tipo === 'entero') {
                return <NumberInput className={ancho} label={h} withAsterisk={requerido} disabled={bloqueado} value={field.value ?? ''} onChange={(x) => field.onChange(x)} onBlur={field.onBlur}
                  decimalScale={tipo === 'entero' ? 0 : f === 'tarifa' ? 2 : 6} decimalSeparator="." allowDecimal={tipo !== 'entero'} error={error} />
              }
              if (tipo === 'clave') return <PasswordInput className={ancho} label={h} withAsterisk={requerido} value={field.value ?? ''} onChange={field.onChange} onBlur={field.onBlur} autoComplete="new-password" error={error} />
              const tipoHtml = tipo === 'fechahora' ? 'datetime-local' : tipo === 'fecha' ? 'date' : tipo === 'hora' ? 'time' : 'text'
              return <TextInput className={ancho} label={h} withAsterisk={requerido} disabled={bloqueado} type={tipoHtml} value={field.value ?? ''} onChange={field.onChange} onBlur={field.onBlur} error={error} />
            }} />
          )
        })}
      </div>
      {errorGeneral && <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-quito-rojo-600"><AlertCircle className="mt-0.5 size-4 shrink-0" />{errorGeneral}</p>}
      <div className="mt-6 flex items-center justify-end gap-2">
        {!isValid && <span className="mr-auto text-xs text-pizarra">Completa los campos marcados para guardar.</span>}
        <Button type="button" variant="outline" onClick={onCancelar}>Cancelar</Button>
        <Button type="submit" disabled={isSubmitting || !isValid}>{isSubmitting ? <><Loader2 className="animate-spin" />Guardando…</> : esEdicion ? 'Guardar cambios' : 'Crear registro'}</Button>
      </div>
    </form>
  )
}
