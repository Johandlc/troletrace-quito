// Cliente HTTP de la API interna (Spring Boot, /api/v1). Es el "interceptor" del front:
//  · agrega "Authorization: Bearer <token>" a cada petición (el JWT que devolvió el login);
//  · si la API responde 401 (token vencido o alterado) borra el token y avisa para volver al login;
//  · desenvuelve ApiResponse { success, message, data } y convierte los errores (ApiError) en una excepción
//    con el mensaje, el código HTTP y los errores por campo (para mostrarlos debajo de cada campo del formulario).
const BASE = import.meta.env.VITE_API_URL ?? '/api/v1'
const CLAVE_TOKEN = 'troletrace.token'

export class ApiError extends Error {
  constructor(message, status, cuerpo) {
    super(message)
    this.status = status
    this.error = cuerpo?.error ?? null
    this.campos = cuerpo?.campos ?? null // { campo: 'mensaje' } en los 400 de validación
    this.data = cuerpo?.detalle ?? null // detalle extra (p. ej. { codigo } de un rechazo)
  }
}

/** Dónde vive el JWT: localStorage, para que la sesión sobreviva a recargar la página. */
export const token = {
  leer: () => { try { return localStorage.getItem(CLAVE_TOKEN) } catch { return null } },
  guardar: (t) => { try { localStorage.setItem(CLAVE_TOKEN, t) } catch { /* modo privado */ } },
  borrar: () => { try { localStorage.removeItem(CLAVE_TOKEN) } catch { /* modo privado */ } },
}

let alVencer = null
/** La app registra aquí qué hacer cuando el token deja de servir (volver al login). */
export const alSesionVencida = (fn) => { alVencer = fn }

async function request(method, path, body) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const t = token.leer()
  if (t) headers.Authorization = `Bearer ${t}`
  let res
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError('No hay conexión con el servidor', 0, null)
  }
  let json = null
  if (res.status !== 204) { try { json = await res.json() } catch { /* sin cuerpo */ } }
  if (!res.ok || json?.success === false) {
    if (res.status === 401 && t && !path.startsWith('/auth/login')) { token.borrar(); alVencer?.() }
    const msg = res.status === 403 ? 'Tu rol no permite esta acción' : (json?.mensaje || json?.message || `HTTP ${res.status}`)
    throw new ApiError(msg, res.status, json)
  }
  return json?.data ?? null
}

export const http = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  put: (p, b) => request('PUT', p, b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
}

/** ¿Responde el backend? Devuelve la portada pública del login o null. */
export async function detectarBackend(timeout = 2500) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(`${BASE}/auth/portada`, { signal: ctrl.signal })
    const json = await res.json()
    return res.ok && json?.success ? json.data : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}
