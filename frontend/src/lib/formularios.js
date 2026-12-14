// Ayudas para los formularios reactivos (React Hook Form + Zod).
// Barrera 1 (front): Zod valida mientras se escribe y deshabilita "Guardar".
// Barrera 2 (back): si Bean Validation responde 400, sus errores por campo se pintan en el mismo campo.
// Barrera 3 (base de datos): UNIQUE/CHECK → 409, que se muestra como error del formulario.
import { z } from 'zod'

/** Copia los errores por campo de un ApiError (400) a React Hook Form. Devuelve true si había alguno. */
export function erroresDelServidor(error, setError, campos) {
  const porCampo = error?.campos
  if (!porCampo) return false
  let alguno = false
  for (const [campo, mensaje] of Object.entries(porCampo)) {
    const destino = campos?.[campo] ?? campo
    setError(destino, { type: 'server', message: mensaje })
    alguno = true
  }
  return alguno
}

/** Número entero desde un input (vacío → undefined, para que "obligatorio" funcione). */
export const entero = (msg = 'Escribe un número entero') =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? undefined : Number(v)), z.number({ error: 'Obligatorio' }).int(msg))

export const decimal = () =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? undefined : Number(v)), z.number({ error: 'Obligatorio' }))

export const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Hora inválida (HH:mm)')
export const aMinutos = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + b }

/** Debounce con promesa, para la validación asíncrona (se consulta al back cuando se deja de escribir). */
export function conRetraso(fn, ms = 350) {
  // Debounce para validaciones asíncronas: sólo consulta el valor final que quedó escrito.
  // Las llamadas que esperan el mismo valor comparten la respuesta (y se guarda en caché), así el
  // resultado no se pierde cuando RHF vuelve a validar todo el formulario al cambiar otro campo.
  let t
  let esperando = []
  const cache = new Map()
  return (...args) => {
    const clave = JSON.stringify(args)
    if (cache.has(clave)) return Promise.resolve(cache.get(clave))
    return new Promise((resolve) => {
      clearTimeout(t)
      esperando.push({ clave, resolve })
      t = setTimeout(async () => {
        const lote = esperando
        esperando = []
        let r
        try { r = await fn(...args); cache.set(clave, r) } catch { r = undefined }
        for (const e of lote) e.resolve(e.clave === clave ? r : undefined)
      }, ms)
    })
  }
}
