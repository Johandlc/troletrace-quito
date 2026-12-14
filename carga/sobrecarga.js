// Prueba de sobrecarga de TroleTrace en ambiente de producción (k6, https://k6.io).
//
//   k6 run -e BASE=http://localhost:8080 -e ADMIN_PASS=... -e PERFIL=sobrecarga carga/sobrecarga.js
//
// Dos grupos de usuarios al mismo tiempo, como en la vida real:
//  · pasajeros: cada usuario virtual abre la página, crea su cuenta (rol USUARIO; recibe su JWT, igual que el
//    navegador) y luego consulta el corredor cada 1–3 s con "Authorization: Bearer": estado de las paradas,
//    recomendación, paradas, unidades, mapa de calor. La cantidad de pasajeros sube según el PERFIL.
//  · sistema externo: mientras tanto envía por SOAP (EnviarLote, lotes de 1 000) el CSV de 10 000 lecturas y comprueba
//    que insertadas + duplicadas + rechazadas = filas enviadas (nada se pierde aunque el sitio esté saturado).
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
const SOAP_SISTEMA = __ENV.SOAP_SISTEMA || 'EPMTPQ-CONTADORES'
const SOAP_CLAVE = __ENV.SOAP_CLAVE || 'Contadores-Dev-2026'
const CSV = open('../datos-carga/afluencia_10000.csv').split('\n').slice(1).filter(Boolean).map((l, i) => ({ linea: i + 2, c: l.split(',') }))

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
let token = null // JWT de este usuario virtual (cada VU es un navegador distinto)
const auth = () => ({ Authorization: `Bearer ${token}` })
const umbralesPorEndpoint = Object.fromEntries(ENDPOINTS.map((n) => [`http_req_duration{nombre:${n}}`, ['p(95)<3000']]))

export const options = {
  scenarios: {
    pasajeros: { executor: 'ramping-vus', exec: 'pasajero', startVUs: 0, stages: PERFILES[PERFIL], gracefulRampDown: '20s' },
    // las cargas SOAP arrancan cuando ya hay muchos pasajeros conectados (en sobrecarga: ~300 usuarios)
    administrador: { executor: 'per-vu-iterations', exec: 'sistemaExterno', vus: 1, iterations: 1, startTime: __ENV.CARGAS_INICIO || INICIO_CARGAS[PERFIL], maxDuration: '25m' },
  },
  thresholds: {
    'http_req_failed{grupo:pasajero}': ['rate<0.01'],
    'http_req_duration{grupo:pasajero}': ['p(95)<1500', 'p(99)<4000'],
    checks: ['rate>0.99'],
    cargas_completas: ['rate==1'],
    ...umbralesPorEndpoint,
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  setupTimeout: '2m',
}

const errores = new Counter('respuestas_con_error')
const cargaMs = new Trend('carga_soap_ms', true)
const cargaGuardados = new Counter('carga_soap_guardados')
const cargaRechazados = new Counter('carga_soap_rechazados')
const cargasCompletas = new Rate('cargas_completas')

function post(url, cuerpo, tags) {
  return http.post(url, JSON.stringify(cuerpo), { headers: { 'Content-Type': 'application/json', ...(token ? auth() : {}) }, tags })
}
const get = (url, tags) => http.get(url, { headers: auth(), tags })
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
  token = r.json('data.token')
}

export function setup() {
  const tags = { grupo: 'preparacion' }
  entrarAdmin(tags)
  const r = get(`${API}/paradas`, tags)
  const paradas = r.json('data').filter((p) => p.activa).map((p) => p.id)
  if (!paradas.length) fail('La base no tiene paradas')
  return { paradas, inicio: Date.now() }
}

// --------------------------------------------------------------------------------------------- pasajeros
export function pasajero(datos) {
  const tags = { grupo: 'pasajero' }
  if (exec.vu.iterationInScenario === 0) {
    verificar(http.get(`${BASE}/`, { tags: { ...tags, nombre: 'portada' } }), 'portada')
    const usuario = `k6_${exec.vu.idInTest}_${Date.now().toString(36)}`
    const r = post(`${API}/auth/registro`, { username: usuario, nombre: `Pasajero ${exec.vu.idInTest}`, password: 'Pasajero2026' }, { ...tags, nombre: 'registro' })
    if (!verificar(r, 'registro', 201)) { sleep(2); return }
    token = r.json('data.token')
  }
  if (!token) { sleep(2); return }
  const p = datos.paradas
  const origen = p[Math.floor(Math.random() * p.length)]
  const destino = p[Math.floor(Math.random() * p.length)]
  verificar(get(`${API}/movilidad/estado?destinoId=${destino}`, { ...tags, nombre: 'estado' }), 'estado')
  sleep(0.5 + Math.random())
  verificar(get(`${API}/movilidad/recomendacion?origenId=${origen}&destinoId=${destino}`, { ...tags, nombre: 'recomendacion' }), 'recomendacion')
  const azar = Math.random()
  if (azar < 0.3) verificar(get(`${API}/paradas`, { ...tags, nombre: 'paradas' }), 'paradas')
  else if (azar < 0.5) verificar(get(`${API}/unidades`, { ...tags, nombre: 'unidades' }), 'unidades')
  else if (azar < 0.65) verificar(get(`${API}/movilidad/mapa-calor`, { ...tags, nombre: 'mapa_calor' }), 'mapa_calor')
  else if (azar < 0.75) verificar(get(`${API}/auth/me`, { ...tags, nombre: 'me' }), 'me')
  sleep(1 + Math.random() * 2)
}

// --------------------------------------------------------------------------------------------- sistema externo (SOAP)
const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
function sobre(cuerpo) {
  return `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="urn:troletrace:afluencia:v1"><soap:Header><t:Credencial><t:sistema>${SOAP_SISTEMA}</t:sistema><t:clave>${esc(SOAP_CLAVE)}</t:clave></t:Credencial></soap:Header><soap:Body>${cuerpo}</soap:Body></soap:Envelope>`
}
export function sistemaExterno() {
  const tags = { grupo: 'sistema_externo' }
  const t0 = Date.now()
  const lote = 1000
  let idCarga = null
  let suma = 0
  for (let i = 0; i < CSV.length; i += lote) {
    const filas = CSV.slice(i, i + lote)
    const ultimo = i + lote >= CSV.length
    const regs = filas.map(({ linea, c }) => `<t:registro linea="${linea}"><t:codigoParada>${esc(c[0])}</t:codigoParada><t:fechaHora>${esc(c[1])}</t:fechaHora><t:personasEspera>${esc(c[2])}</t:personasEspera>${c[3] ? `<t:ingresos>${esc(c[3])}</t:ingresos>` : ''}${c[4] ? `<t:salidas>${esc(c[4])}</t:salidas>` : ''}${c[5] ? `<t:sentido>${esc(c[5])}</t:sentido>` : ''}</t:registro>`).join('')
    const cab = idCarga ? `<t:idCarga>${idCarga}</t:idCarga>` : `<t:archivo>k6-afluencia_10000.csv</t:archivo><t:totalFilas>${CSV.length}</t:totalFilas>`
    const r = http.post(`${BASE}/ws/afluencia`, sobre(`<t:EnviarLoteRequest>${cab}<t:numeroLote>${i / lote + 1}</t:numeroLote><t:ultimo>${ultimo}</t:ultimo><t:registros>${regs}</t:registros></t:EnviarLoteRequest>`),
      { headers: { 'Content-Type': 'text/xml; charset=utf-8' }, tags: { ...tags, nombre: 'enviar_lote' }, timeout: '120s' })
    if (!verificar(r, 'lote SOAP', 200)) { cargasCompletas.add(false); return }
    const v = (n) => Number((new RegExp(`<${n}>(\\d+)</${n}>`).exec(r.body) || [])[1] || 0)
    idCarga = v('idCarga')
    suma += v('insertados') + v('duplicados') + v('rechazados')
    cargaGuardados.add(v('insertados'))
    cargaRechazados.add(v('rechazados'))
  }
  const ms = Date.now() - t0
  const cuadra = suma === CSV.length
  cargasCompletas.add(cuadra)
  check(null, { [`carga SOAP: insertadas + duplicadas + rechazadas = ${CSV.length}`]: () => cuadra })
  cargaMs.add(ms)
  console.log(`CARGA|${CSV.length}|${idCarga}|${suma}|${ms}`)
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
