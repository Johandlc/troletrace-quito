// Prueba de sobrecarga de TroleTrace en ambiente de producción (k6, https://k6.io).
//
//   k6 run -e BASE=http://localhost:8080 -e ADMIN_PASS=... -e PERFIL=sobrecarga carga/sobrecarga.js
//
// Dos grupos de usuarios al mismo tiempo, como en la vida real:
//  · pasajeros: cada usuario virtual abre la página, crea su cuenta (rol USUARIO, con CSRF y sesión, igual que el
//    navegador) y luego consulta el corredor cada 1–3 s: estado de las paradas, recomendación, paradas, unidades,
//    mapa de calor. La cantidad de pasajeros sube según el PERFIL.
//  · administrador: mientras tanto lanza las cargas SOAP de 2 000, 5 000, 10 000 y 100 000 registros, espera a que
//    terminen y comprueba que guardados + rechazados = registros enviados (nada se pierde aunque el sitio esté saturado).
//
// Perfiles: humo (10 usuarios, 1 min) · carga (100 usuarios) · sobrecarga (sube hasta 500) · pico (600 de golpe).
import http from 'k6/http'
import { check, sleep, fail } from 'k6'
import { Counter, Rate, Trend } from 'k6/metrics'
import exec from 'k6/execution'

const BASE = __ENV.BASE || 'http://localhost:8080'
const API = `${BASE}/api/v1`
const ADMIN_USER = __ENV.ADMIN_USER || 'admin'
const ADMIN_PASS = __ENV.ADMIN_PASS || 'Admin-Prod-2026'
const PERFIL = __ENV.PERFIL || 'sobrecarga'
const CARGAS = (__ENV.CARGAS || '2000,5000,10000,100000').split(',').filter(Boolean).map(Number)

const PERFILES = {
  humo: [{ duration: '1m', target: 10 }],
  carga: [{ duration: '1m', target: 100 }, { duration: '3m', target: 100 }, { duration: '30s', target: 0 }],
  sobrecarga: [
    { duration: '1m', target: 50 }, { duration: '2m', target: 150 }, { duration: '2m', target: 300 },
    { duration: '2m', target: 500 }, { duration: '1m', target: 500 }, { duration: '1m', target: 0 },
  ],
  pico: [{ duration: '30s', target: 10 }, { duration: '15s', target: 600 }, { duration: '1m', target: 600 }, { duration: '30s', target: 0 }],
}
const INICIO_CARGAS = { humo: '20s', carga: '1m30s', sobrecarga: '4m', pico: '50s' }
if (!PERFILES[PERFIL]) fail(`PERFIL desconocido: ${PERFIL}`)

const ENDPOINTS = ['portada', 'registro', 'estado', 'recomendacion', 'paradas', 'unidades', 'mapa_calor', 'me']
const umbralesPorEndpoint = Object.fromEntries(ENDPOINTS.map((n) => [`http_req_duration{nombre:${n}}`, ['p(95)<3000']]))

export const options = {
  scenarios: {
    pasajeros: { executor: 'ramping-vus', exec: 'pasajero', startVUs: 0, stages: PERFILES[PERFIL], gracefulRampDown: '20s' },
    // las cargas SOAP arrancan cuando ya hay muchos pasajeros conectados (en sobrecarga: ~300 usuarios)
    administrador: { executor: 'per-vu-iterations', exec: 'administrador', vus: 1, iterations: 1, startTime: __ENV.CARGAS_INICIO || INICIO_CARGAS[PERFIL], maxDuration: '25m' },
  },
  thresholds: {
    'http_req_failed{grupo:pasajero}': ['rate<0.01'],
    'http_req_duration{grupo:pasajero}': ['p(95)<1500', 'p(99)<4000'],
    checks: ['rate>0.99'],
    cargas_completas: ['rate==1'],
    ...umbralesPorEndpoint,
  },
  noCookiesReset: true, // como un navegador: la cookie de sesión se conserva entre consultas
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  setupTimeout: '2m',
}

const errores = new Counter('respuestas_con_error')
const cargaMs = new Trend('carga_soap_ms', true)
const cargaGuardados = new Counter('carga_soap_guardados')
const cargaRechazados = new Counter('carga_soap_rechazados')
const cargasCompletas = new Rate('cargas_completas')

const xsrf = () => {
  const c = http.cookieJar().cookiesForURL(BASE)['XSRF-TOKEN']
  return c && c[0]
}
function post(url, cuerpo, tags) {
  if (!xsrf()) http.get(`${API}/auth/csrf`, { tags: { ...tags, nombre: 'csrf' } })
  return http.post(url, JSON.stringify(cuerpo), { headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf() }, tags })
}
const vistos = {}
function verificar(r, nombre, esperado = 200) {
  const ok = check(r, { [`${nombre} responde ${esperado}`]: (x) => x.status === esperado })
  if (!ok) {
    errores.add(1, { nombre, estado: String(r.status) })
    const clave = `${nombre}|${r.status}`
    vistos[clave] = (vistos[clave] || 0) + 1
    // primera vez que aparece cada error en este usuario virtual (sólo los 3 primeros usuarios, para no inundar el log)
    if (vistos[clave] === 1 && exec.vu.idInTest <= 3) console.warn(`ERROR|${nombre}|${r.status}|${String(r.body || r.error || '').slice(0, 200).replace(/\s+/g, ' ')}`)
  }
  return ok
}
function entrarAdmin(tags) {
  const r = post(`${API}/auth/login`, { username: ADMIN_USER, password: ADMIN_PASS }, { ...tags, nombre: 'login' })
  if (r.status !== 200) fail(`No pude entrar como ${ADMIN_USER}: HTTP ${r.status} ${r.body}`)
}

export function setup() {
  const tags = { grupo: 'preparacion' }
  entrarAdmin(tags)
  const r = http.get(`${API}/paradas`, { tags })
  const paradas = r.json('data').filter((p) => p.activa).map((p) => p.id)
  if (!paradas.length) fail('La base no tiene paradas')
  return { paradas, inicio: Date.now() }
}

// --------------------------------------------------------------------------------------------- pasajeros
export function pasajero(datos) {
  const tags = { grupo: 'pasajero' }
  if (exec.vu.iterationInScenario === 0) {
    verificar(http.get(`${BASE}/`, { tags: { ...tags, nombre: 'portada' } }), 'portada')
    http.get(`${API}/auth/csrf`, { tags: { ...tags, nombre: 'csrf' } })
    const usuario = `k6_${exec.vu.idInTest}_${Date.now().toString(36)}`
    const r = post(`${API}/auth/registro`, { username: usuario, nombre: `Pasajero ${exec.vu.idInTest}`, password: 'Pasajero2026' }, { ...tags, nombre: 'registro' })
    if (!verificar(r, 'registro', 201)) { sleep(2); return }
  }
  const p = datos.paradas
  const origen = p[Math.floor(Math.random() * p.length)]
  const destino = p[Math.floor(Math.random() * p.length)]
  verificar(http.get(`${API}/movilidad/estado?destinoId=${destino}`, { tags: { ...tags, nombre: 'estado' } }), 'estado')
  sleep(0.5 + Math.random())
  verificar(http.get(`${API}/movilidad/recomendacion?origenId=${origen}&destinoId=${destino}`, { tags: { ...tags, nombre: 'recomendacion' } }), 'recomendacion')
  const azar = Math.random()
  if (azar < 0.3) verificar(http.get(`${API}/paradas`, { tags: { ...tags, nombre: 'paradas' } }), 'paradas')
  else if (azar < 0.5) verificar(http.get(`${API}/unidades`, { tags: { ...tags, nombre: 'unidades' } }), 'unidades')
  else if (azar < 0.65) verificar(http.get(`${API}/movilidad/mapa-calor`, { tags: { ...tags, nombre: 'mapa_calor' } }), 'mapa_calor')
  else if (azar < 0.75) verificar(http.get(`${API}/auth/me`, { tags: { ...tags, nombre: 'me' } }), 'me')
  sleep(1 + Math.random() * 2)
}

// --------------------------------------------------------------------------------------------- administrador
export function administrador() {
  const tags = { grupo: 'administrador' }
  entrarAdmin(tags)
  for (const cantidad of CARGAS) {
    const t0 = Date.now()
    const r = post(`${API}/cargas/simular-soap`, { cantidad, porcentajeErrores: 5 }, { ...tags, nombre: 'simular_soap' })
    if (!verificar(r, `carga ${cantidad} aceptada`, 202)) { cargasCompletas.add(false, { cantidad: String(cantidad) }); continue }
    const id = r.json('data.id')
    let c = r.json('data')
    while (c.estado === 'EN_PROCESO' && Date.now() - t0 < 20 * 60000) {
      sleep(2)
      const s = http.get(`${API}/cargas/${id}`, { tags: { ...tags, nombre: 'avance_carga' } })
      if (s.status === 200) c = s.json('data')
    }
    const ms = Date.now() - t0
    const cuadra = c.guardados + c.rechazados === cantidad
    const ok = c.estado !== 'EN_PROCESO' && c.estado !== 'FALLIDA' && cuadra
    cargasCompletas.add(ok, { cantidad: String(cantidad) })
    check(c, { [`carga ${cantidad}: guardados + rechazados = ${cantidad}`]: () => cuadra })
    cargaMs.add(ms, { cantidad: String(cantidad) })
    cargaGuardados.add(c.guardados, { cantidad: String(cantidad) })
    cargaRechazados.add(c.rechazados, { cantidad: String(cantidad) })
    console.log(`CARGA|${cantidad}|${c.estado}|${c.guardados}|${c.rechazados}|${ms}|${c.duracionMs}|${(c.mensaje || '').replace(/\|/g, '/')}`)
  }
}

// --------------------------------------------------------------------------------------------- resumen
export function handleSummary(d) {
  const m = d.metrics
  const v = (k, s) => (m[k] && m[k].values[s] != null ? m[k].values[s] : null)
  const ms = (x) => (x == null ? '—' : x >= 1000 ? `${(x / 1000).toFixed(2)} s` : `${Math.round(x)} ms`)
  const pct = (x) => (x == null ? '—' : `${(x * 100).toFixed(2)} %`)
  const filas = ENDPOINTS.map((n) => {
    const k = `http_req_duration{nombre:${n}}`
    return `| ${n} | ${ms(v(k, 'med'))} | ${ms(v(k, 'p(95)'))} | ${ms(v(k, 'p(99)'))} | ${ms(v(k, 'max'))} |`
  })
  const umbrales = Object.entries(m).flatMap(([k, x]) => Object.entries(x.thresholds || {}).map(([u, r]) => `| \`${k}\` | \`${u}\` | ${r.ok ? '✅' : '❌'} |`))
  const md = [
    `# Prueba de sobrecarga · perfil ${PERFIL}`,
    '',
    `- Usuarios virtuales máximos: **${v('vus_max', 'max')}**`,
    `- Peticiones HTTP: **${v('http_reqs', 'count')}** (${(v('http_reqs', 'rate') || 0).toFixed(1)} por segundo)`,
    `- Peticiones fallidas de pasajeros: **${pct(v('http_req_failed{grupo:pasajero}', 'rate'))}**`,
    `- Tiempo de respuesta de pasajeros: mediana ${ms(v('http_req_duration{grupo:pasajero}', 'med'))}, p95 ${ms(v('http_req_duration{grupo:pasajero}', 'p(95)'))}, p99 ${ms(v('http_req_duration{grupo:pasajero}', 'p(99)'))}`,
    `- Verificaciones correctas: **${pct(v('checks', 'rate'))}**`,
    `- Respuestas con error: **${v('respuestas_con_error', 'count') ?? 0}**`,
    '',
    '| Endpoint | Mediana | p95 | p99 | Máximo |', '|---|---|---|---|---|', ...filas,
    '',
    '| Métrica | Umbral | ¿Cumple? |', '|---|---|---|', ...umbrales,
    '',
  ].join('\n')
  return { stdout: md + '\n', 'resultados/resumen.md': md, 'resultados/resumen.json': JSON.stringify(d, null, 1) }
}
