// Cliente HTTP de la API interna (Spring Boot, /api/v1) — mismo patrón que EcoTrace CRM.
//  · Envía la cookie de sesión (credentials: 'include').
//  · CSRF: en peticiones que modifican datos reenvía la cookie XSRF-TOKEN en la cabecera X-XSRF-TOKEN.
//  · Desenvuelve ApiResponse { success, message, data } y lanza ApiError con status y detalle.
const BASE = import.meta.env.VITE_API_URL ?? '/api/v1'

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

const leerCookie = (n) => document.cookie.split('; ').find((c) => c.startsWith(`${n}=`))?.split('=')[1]

async function tokenCsrf() {
  let t = leerCookie('XSRF-TOKEN')
  if (!t) {
    await fetch(`${BASE}/auth/csrf`, { credentials: 'include' })
    t = leerCookie('XSRF-TOKEN')
  }
  return t ? decodeURIComponent(t) : null
}

async function request(method, path, body) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET') {
    const t = await tokenCsrf()
    if (t) headers['X-XSRF-TOKEN'] = t
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, credentials: 'include' })
  let json = null
  try { json = await res.json() } catch { /* sin cuerpo */ }
  if (!res.ok || json?.success === false) {
    const campos = res.status === 400 && json?.data && typeof json.data === 'object'
      ? ` (${Object.entries(json.data).map(([k, v]) => `${k}: ${v}`).join(', ')})` : ''
    const msg = res.status === 401 ? 'Tu sesión terminó: vuelve a iniciar sesión' : res.status === 403 ? 'Tu rol no permite esta acción' : (json?.message || `HTTP ${res.status}`)
    throw new ApiError(msg + campos, res.status, json?.data)
  }
  return json?.data
}

export const http = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  put: (p, b) => request('PUT', p, b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
}

/** Envía un sobre SOAP 1.1 a /ws/afluencia y devuelve el XML de respuesta (también en caso de Fault). */
export async function soap(xml, accion) {
  const res = await fetch('/ws/afluencia', {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: `"urn:troletrace:afluencia:v1/${accion}"` },
    body: xml,
  })
  const texto = await res.text()
  if (res.status === 401 || res.status === 403) throw new ApiError('El servicio SOAP es sólo para el administrador', res.status)
  return { status: res.status, xml: texto }
}

/** ¿Responde el backend? Devuelve la portada pública del login o null. */
export async function detectarBackend(timeout = 2500) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeout)
  try {
    const res = await fetch(`${BASE}/auth/portada`, { signal: ctrl.signal, credentials: 'include' })
    const json = await res.json()
    return res.ok && json?.success ? json.data : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}
