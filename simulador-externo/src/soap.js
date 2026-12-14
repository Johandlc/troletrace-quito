// Cliente SOAP del sistema externo, sin librerías: arma los sobres XML del contrato de TroleTrace
// (WSDL en /ws/afluencia?wsdl) y los envía con Content-Type: text/xml. Funciona en el navegador y en Node 18+.
//
// Equivale al cliente que generaría wsimport: una función por operación (EnviarLote, ConsultarCarga) y la
// credencial del sistema en la cabecera del sobre.

export const NS = 'urn:troletrace:afluencia:v1'
const SOAP = 'http://schemas.xmlsoap.org/soap/envelope/'
export const COLUMNAS = ['codigo_parada', 'fecha_hora', 'personas_espera', 'ingresos', 'salidas', 'sentido']

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const des = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')

function sobre(sistema, clave, cuerpo) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="${SOAP}" xmlns:t="${NS}">
  <soap:Header><t:Credencial><t:sistema>${esc(sistema)}</t:sistema><t:clave>${esc(clave)}</t:clave></t:Credencial></soap:Header>
  <soap:Body>${cuerpo}</soap:Body>
</soap:Envelope>`
}

/** Una fila del CSV → <t:registro linea="n">. Los campos obligatorios van aunque estén vacíos (el servidor los rechaza con su línea). */
function registro({ linea, campos }) {
  const [codigo, fecha, personas, ingresos, salidas, sentido] = campos
  let x = `<t:registro linea="${linea}"><t:codigoParada>${esc(codigo)}</t:codigoParada><t:fechaHora>${esc(fecha)}</t:fechaHora><t:personasEspera>${esc(personas)}</t:personasEspera>`
  if (ingresos) x += `<t:ingresos>${esc(ingresos)}</t:ingresos>`
  if (salidas) x += `<t:salidas>${esc(salidas)}</t:salidas>`
  if (sentido) x += `<t:sentido>${esc(sentido)}</t:sentido>`
  return x + '</t:registro>'
}

export function sobreEnviarLote({ sistema, clave, idCarga, archivo, totalFilas, numeroLote, ultimo, filas }) {
  let c = '<t:EnviarLoteRequest>'
  if (idCarga) c += `<t:idCarga>${idCarga}</t:idCarga>`
  else c += `<t:archivo>${esc(archivo).slice(0, 120)}</t:archivo><t:totalFilas>${totalFilas}</t:totalFilas>`
  c += `<t:numeroLote>${numeroLote}</t:numeroLote><t:ultimo>${ultimo}</t:ultimo><t:registros>${filas.map(registro).join('')}</t:registros></t:EnviarLoteRequest>`
  return sobre(sistema, clave, c)
}

export function sobreConsultarCarga({ sistema, clave, idCarga, maxErrores = 50 }) {
  return sobre(sistema, clave, `<t:ConsultarCargaRequest><t:idCarga>${idCarga}</t:idCarga><t:maxErrores>${maxErrores}</t:maxErrores></t:ConsultarCargaRequest>`)
}

/** POST del sobre. SOAP 1.1: SOAPAction en la cabecera HTTP; un Fault llega con HTTP 500. */
export async function enviar(url, xml, accion) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: `"${NS}/${accion}"` }, body: xml })
  return { status: res.status, xml: await res.text() }
}

/** Lee la respuesta: valores sueltos, filas con problema (rechazo, duplicado, error) o el Fault. */
export function leer(xml) {
  if (/<soap:Fault>|<Fault>/.test(xml)) {
    const codigo = /<codigo>([^<]*)<\/codigo>/.exec(xml)?.[1] ?? 'FAULT'
    const mensaje = /<faultstring[^>]*>([^<]*)<\/faultstring>/.exec(xml)?.[1] ?? ''
    return { fault: { codigo, mensaje: des(mensaje) } }
  }
  const valor = (n) => { const m = new RegExp(`<${n}>([^<]*)</${n}>`).exec(xml); return m ? des(m[1]) : null }
  const filas = []
  for (const m of xml.matchAll(/<(rechazo|duplicado|error)><linea>(\d+)<\/linea><codigo>([^<]*)<\/codigo><mensaje>([^<]*)<\/mensaje><\/\1>/g)) {
    filas.push({ tipo: m[1], linea: Number(m[2]), codigo: m[3], mensaje: des(m[4]) })
  }
  return { valor, filas }
}

/** CSV → [{linea, campos}] (línea 1 = encabezado). */
export function leerCsv(texto) {
  const lineas = texto.replace(/\r/g, '').split('\n')
  const cab = lineas[0].trim().toLowerCase()
  if (cab !== COLUMNAS.join(',')) throw new Error(`Encabezado inesperado: se esperaba ${COLUMNAS.join(',')}`)
  const filas = []
  for (let i = 1; i < lineas.length; i++) {
    if (lineas[i] === '') continue
    filas.push({ linea: i + 1, campos: lineas[i].split(',').map((c) => c.trim()) })
  }
  return filas
}

/** Mueve las fechas N días (para que varios sistemas a la vez envíen datos distintos). */
export function desplazar(filas, dias) {
  if (!dias) return filas
  return filas.map((f) => {
    const d = new Date(f.campos[1] + 'Z')
    if (Number.isNaN(d.getTime())) return f
    const n = new Date(d.getTime() + dias * 86400000).toISOString().slice(0, 19)
    return { ...f, campos: [f.campos[0], n, ...f.campos.slice(2)] }
  })
}

/**
 * Envía un CSV completo en lotes por EnviarLote: el primero abre la carga, los intermedios pueden ir en paralelo,
 * el último la cierra. alLote({numero, total, filas, insertados, duplicados, rechazados, ms, xml}) informa el avance.
 */
export async function enviarCarga({ url, sistema, clave, filas, archivo, tamanoLote = 1000, paralelo = 1, alLote, senal }) {
  const lotes = []
  for (let i = 0; i < filas.length; i += tamanoLote) lotes.push(filas.slice(i, i + tamanoLote))
  const t0 = performance.now()
  const totales = { insertados: 0, duplicados: 0, rechazados: 0, lotes: 0 }
  let idCarga = null

  const mandar = async (k) => {
    if (senal?.aborted) throw new Error('Carga detenida')
    const ultimo = k === lotes.length - 1
    const xml = sobreEnviarLote({ sistema, clave, idCarga, archivo, totalFilas: filas.length, numeroLote: k + 1, ultimo, filas: lotes[k] })
    const t = performance.now()
    const r = await enviar(url, xml, 'EnviarLote')
    const ms = performance.now() - t
    const l = leer(r.xml)
    if (l.fault) { const e = new Error(`Lote ${k + 1}: ${l.fault.codigo} · ${l.fault.mensaje}`); e.fault = l.fault; e.xml = r.xml; throw e }
    const info = {
      numero: k + 1, total: lotes.length, filas: lotes[k].length, ms,
      idCarga: Number(l.valor('idCarga')), insertados: Number(l.valor('insertados')), duplicados: Number(l.valor('duplicados')),
      rechazados: Number(l.valor('rechazados')), estado: l.valor('estadoCarga'), problemas: l.filas, xmlEnviado: k === 0 ? xml : null, xml: r.xml,
    }
    totales.insertados += info.insertados; totales.duplicados += info.duplicados; totales.rechazados += info.rechazados; totales.lotes++
    alLote?.(info)
    return info
  }

  const primero = await mandar(0)
  idCarga = primero.idCarga
  if (lotes.length > 1) {
    let siguiente = 1
    const trabajador = async () => { while (siguiente < lotes.length - 1) await mandar(siguiente++) }
    await Promise.all(Array.from({ length: Math.max(1, paralelo) }, trabajador))
    await mandar(lotes.length - 1)
  }
  const ms = performance.now() - t0
  return { idCarga, filas: filas.length, ...totales, ms, filasPorSeg: filas.length / (ms / 1000) }
}

export async function consultarCarga({ url, sistema, clave, idCarga, maxErrores = 50 }) {
  const r = await enviar(url, sobreConsultarCarga({ sistema, clave, idCarga, maxErrores }), 'ConsultarCarga')
  const l = leer(r.xml)
  if (l.fault) { const e = new Error(`${l.fault.codigo} · ${l.fault.mensaje}`); e.fault = l.fault; throw e }
  const n = (k) => Number(l.valor(k))
  return {
    idCarga: n('idCarga'), estado: l.valor('estado'), sistema: l.valor('sistema'), archivo: l.valor('archivo'), totalFilas: n('totalFilas'),
    procesados: n('procesados'), insertados: n('insertados'), duplicados: n('duplicados'), rechazados: n('rechazados'), lotes: n('lotes'),
    duracionMs: l.valor('duracionMs') ? n('duracionMs') : null, mensaje: l.valor('mensaje'), errores: l.filas, xml: r.xml,
  }
}
