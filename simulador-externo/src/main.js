// Pantalla de ContaBus (sistema externo simulado): elige un CSV, lo divide en lotes y envía cada lote por SOAP
// a TroleTrace (EnviarLote). Muestra el avance lote por lote, el resumen y el reporte de ConsultarCarga,
// y guarda cada medición para el informe de saturación.
import './estilos.css'
import { consultarCarga, desplazar, enviarCarga, leerCsv } from './soap.js'

const $ = (id) => document.getElementById(id)
const n = (v) => Math.round(v ?? 0).toLocaleString('es-EC')
const CLAVE = 'contabus.mediciones'
const PRUEBAS = {
  a: { archivo: 'afluencia_10000.csv', lote: 1, paralelo: 1, sistemas: 1, nombre: 'a) Fila por fila' },
  b1: { archivo: 'afluencia_10000.csv', lote: 100, paralelo: 1, sistemas: 1, nombre: 'b) Lote 100' },
  b2: { archivo: 'afluencia_10000.csv', lote: 1000, paralelo: 1, sistemas: 1, nombre: 'b) Lote 1000' },
  c: { archivo: 'afluencia_50000.csv', lote: 2000, paralelo: 2, sistemas: 1, nombre: 'c) Volumen alto' },
  d: { archivo: 'afluencia_10000.csv', lote: 2000, paralelo: 1, sistemas: 3, nombre: 'd) 3 sistemas a la vez' },
}
let prueba = null
let freno = null

// conexión recordada
for (const id of ['url', 'sistema', 'clave']) {
  const v = localStorage.getItem(`contabus.${id}`)
  if (v) $(id).value = v
  $(id).addEventListener('change', () => localStorage.setItem(`contabus.${id}`, $(id).value))
}

async function probarConexion() {
  try {
    const r = await fetch(`${$('url').value}?wsdl`)
    $('estado-conexion').textContent = r.ok ? 'TroleTrace responde' : `HTTP ${r.status}`
    $('estado-conexion').className = r.ok ? 'ok' : 'mal'
  } catch {
    $('estado-conexion').textContent = 'sin conexión con TroleTrace'
    $('estado-conexion').className = 'mal'
  }
  $('enlace-wsdl').href = `${$('url').value}?wsdl`
}
probarConexion()
$('url').addEventListener('change', probarConexion)

document.querySelectorAll('[data-prueba]').forEach((b) => b.addEventListener('click', () => {
  const p = PRUEBAS[b.dataset.prueba]
  prueba = p.nombre
  document.querySelector(`input[name=archivo][value="${p.archivo}"]`).checked = true
  $('lote').value = p.lote; $('paralelo').value = p.paralelo; $('sistemas').value = p.sistemas
  document.querySelectorAll('[data-prueba]').forEach((x) => x.classList.toggle('activo', x === b))
}))
for (const id of ['lote', 'paralelo', 'sistemas']) $(id).addEventListener('input', () => { prueba = null; document.querySelectorAll('[data-prueba]').forEach((x) => x.classList.remove('activo')) })

async function leerArchivo() {
  const elegido = document.querySelector('input[name=archivo]:checked').value
  if (elegido === 'propio') {
    const f = $('archivo-propio').files[0]
    if (!f) throw new Error('Elige un archivo CSV')
    return { nombre: f.name, texto: await f.text() }
  }
  const r = await fetch(`/${elegido}`)
  if (!r.ok) throw new Error(`No se encontró ${elegido}`)
  return { nombre: elegido, texto: await r.text() }
}

function mostrarError(m) { $('error').textContent = m; $('error').hidden = !m }

function filaLote(sistema, info) {
  const tr = document.createElement('tr')
  tr.innerHTML = `<td>${sistema}</td><td>${info.numero}/${info.total}</td><td>${n(info.filas)}</td><td class="ok">${n(info.insertados)}</td><td class="dup">${n(info.duplicados)}</td><td class="mal">${n(info.rechazados)}</td><td>${n(info.ms)}</td>`
  const cuerpo = $('lotes')
  if (cuerpo.querySelector('.vacio')) cuerpo.innerHTML = ''
  cuerpo.prepend(tr)
  while (cuerpo.children.length > 14) cuerpo.lastChild.remove()
}

async function enviar() {
  mostrarError('')
  const url = $('url').value.trim(); const sistema = $('sistema').value.trim(); const clave = $('clave').value
  const tamanoLote = Math.min(5000, Math.max(1, Number($('lote').value) || 1000))
  const paralelo = Math.min(8, Math.max(1, Number($('paralelo').value) || 1))
  const sistemas = Math.min(5, Math.max(1, Number($('sistemas').value) || 1))
  let archivo
  try { archivo = await leerArchivo() } catch (e) { return mostrarError(e.message) }
  let filas
  try { filas = leerCsv(archivo.texto) } catch (e) { return mostrarError(e.message) }

  $('enviar').disabled = true; $('detener').disabled = false
  $('lotes').innerHTML = ''; $('reporte').innerHTML = '<p class="vacio">Enviando…</p>'
  freno = new AbortController()
  const total = filas.length * sistemas
  const acum = { filas: 0, ins: 0, dup: 0, rech: 0 }
  const t0 = performance.now()
  const reloj = setInterval(() => {
    const s = (performance.now() - t0) / 1000
    $('d-tiempo').textContent = s.toLocaleString('es-EC', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    $('d-ritmo').textContent = n(acum.filas / Math.max(s, 0.001))
  }, 200)

  try {
    const resultados = await Promise.all(Array.from({ length: sistemas }, (_, k) => enviarCarga({
      url, sistema, clave, archivo: sistemas > 1 ? `${archivo.nombre} (sistema ${k + 1})` : archivo.nombre,
      filas: desplazar(filas, -7 * k), tamanoLote, paralelo, senal: freno.signal,
      alLote: (info) => {
        acum.filas += info.filas; acum.ins += info.insertados; acum.dup += info.duplicados; acum.rech += info.rechazados
        $('d-filas').textContent = n(acum.filas)
        $('t-ins').textContent = n(acum.ins); $('t-dup').textContent = n(acum.dup); $('t-rech').textContent = n(acum.rech)
        const pct = Math.round((acum.filas / total) * 100)
        $('avance').style.width = `${pct}%`
        $('avance').parentElement.setAttribute('aria-valuenow', pct)
        if (info.xmlEnviado) $('xml-enviado').textContent = info.xmlEnviado.length > 6000 ? info.xmlEnviado.slice(0, 6000) + '\n…' : info.xmlEnviado
        $('xml-respuesta').textContent = info.xml.length > 6000 ? info.xml.slice(0, 6000) + '\n…' : info.xml
        filaLote(k + 1, info)
      },
    })))
    const ms = performance.now() - t0
    guardarMedicion({
      prueba: prueba ?? 'Manual', filas: total, lote: tamanoLote, paralelo, sistemas, ms, filasPorSeg: total / (ms / 1000),
      ins: acum.ins, dup: acum.dup, rech: acum.rech, cargas: resultados.map((r) => r.idCarga),
    })
    $('id-consulta').value = resultados[0].idCarga
    await consultar(resultados.map((r) => r.idCarga))
  } catch (e) {
    mostrarError(e.message)
    $('reporte').innerHTML = ''
  } finally {
    clearInterval(reloj)
    $('enviar').disabled = false; $('detener').disabled = true
  }
}

async function consultar(ids) {
  const url = $('url').value.trim(); const sistema = $('sistema').value.trim(); const clave = $('clave').value
  try {
    const cargas = await Promise.all(ids.map((id) => consultarCarga({ url, sistema, clave, idCarga: id, maxErrores: 100 })))
    $('reporte').innerHTML = cargas.map((c) => `
      <article>
        <h3>Carga #${c.idCarga} · ${c.archivo || 'sin nombre'} <span class="estado ${c.estado}">${c.estado.replace('_', ' ').toLowerCase()}</span></h3>
        <p>${n(c.procesados)} de ${n(c.totalFilas)} filas en ${n(c.lotes)} lotes${c.duracionMs != null ? `, ${(c.duracionMs / 1000).toLocaleString('es-EC', { maximumFractionDigits: 1 })} s` : ''}:
          <b class="ok">${n(c.insertados)} insertadas</b>, <b class="dup">${n(c.duplicados)} duplicadas</b>, <b class="mal">${n(c.rechazados)} rechazadas</b>.</p>
        ${c.errores.length ? `<table class="tabla"><thead><tr><th>Línea</th><th>Código</th><th>Motivo</th></tr></thead><tbody>${c.errores.map((e) => `<tr><td>${e.linea}</td><td><code>${e.codigo}</code></td><td>${e.mensaje.replace(/</g, '&lt;')}</td></tr>`).join('')}</tbody></table>
          ${c.rechazados + c.duplicados > c.errores.length ? `<p class="nota">Se muestran las primeras ${c.errores.length}; el reporte completo está en TroleTrace › Integraciones › Cargas recibidas.</p>` : ''}` : ''}
      </article>`).join('')
  } catch (e) { mostrarError(e.message) }
}

function mediciones() { try { return JSON.parse(localStorage.getItem(CLAVE) ?? '[]') } catch { return [] } }
function guardarMedicion(m) { localStorage.setItem(CLAVE, JSON.stringify([...mediciones(), m])); pintarMediciones() }
function pintarMediciones() {
  const l = mediciones()
  $('mediciones').innerHTML = l.length ? l.map((m) => `<tr><td>${m.prueba}</td><td>${n(m.filas)}</td><td>${n(m.lote)}</td><td>${m.paralelo}</td><td>${m.sistemas}</td><td>${(m.ms / 1000).toLocaleString('es-EC', { maximumFractionDigits: 1 })} s</td><td>${n(m.filasPorSeg)}</td><td>${n(m.ins)} / ${n(m.dup)} / ${n(m.rech)}</td></tr>`).join('')
    : '<tr><td colspan="8" class="vacio">Sin mediciones. Usa los botones de prueba y envía.</td></tr>'
}
pintarMediciones()

$('enviar').addEventListener('click', enviar)
$('detener').addEventListener('click', () => freno?.abort())
$('consultar').addEventListener('click', () => { const id = Number($('id-consulta').value); if (id) consultar([id]) })
$('limpiar').addEventListener('click', () => { localStorage.removeItem(CLAVE); pintarMediciones() })
$('copiar').addEventListener('click', async () => {
  const md = ['| Prueba | Filas | Lote | Tiempo | Filas/s | Insertadas / duplicadas / rechazadas |', '|---|---|---|---|---|---|',
    ...mediciones().map((m) => `| ${m.prueba} | ${n(m.filas)} | ${n(m.lote)}${m.paralelo > 1 ? ` (×${m.paralelo})` : ''} | ${(m.ms / 1000).toFixed(1)} s | ${n(m.filasPorSeg)} | ${n(m.ins)} / ${n(m.dup)} / ${n(m.rech)} |`)].join('\n')
  await navigator.clipboard.writeText(md)
  $('copiar').textContent = 'Copiado'
  setTimeout(() => { $('copiar').textContent = 'Copiar como Markdown' }, 1500)
})
