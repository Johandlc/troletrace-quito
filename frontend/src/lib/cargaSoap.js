// Simulación de cargas SOAP en modo local (sin backend): mismas reglas que ProcesadorLoteSoap.java para
// decidir qué se guarda y qué se rechaza, y los mismos códigos de error. Con backend, todo esto lo hace
// Spring Boot y lo guarda en PostgreSQL (carga_datos, afluencia, carga_error).
import { aleatorio, personasEn, sentidoDe, INICIO_SERVICIO, FIN_SERVICIO, inicioDiaQuito } from './modelo'

export const CANTIDADES = [2000, 5000, 10000, 100000]

/** Nombre en español de cada código de rechazo (backend y modo local usan los mismos). */
export const MOTIVOS = {
  PARADA_DESCONOCIDA: 'Parada que no existe',
  PARADA_VACIA: 'Sin código de parada',
  PARADA_INACTIVA: 'Parada fuera de servicio',
  PERSONAS_FUERA_DE_RANGO: 'Personas fuera de rango (0–5000)',
  PERSONAS_INVALIDAS: 'Personas no es un número',
  FECHA_FUTURA: 'Fecha en el futuro',
  FECHA_INVALIDA: 'Fecha u hora mal escrita',
  SENTIDO_INVALIDO: 'Sentido distinto de SN/NS',
  DUPLICADO: 'Lectura repetida',
  XML_INVALIDO: 'No cumple el contrato WSDL',
  ELEMENTO_DESCONOCIDO: 'Elemento desconocido en el sobre',
}

/** Genera un registro (bueno o malo a propósito) como lo mandaría un contador de parada. */
export function generador(paradas, pctErrores, semilla) {
  const r = aleatorio(semilla)
  const usados = new Set()
  const hoy = inicioDiaQuito()
  let ultimo = null
  const dia = (n) => hoy - n * 86400000
  return () => {
    const p = paradas[Math.floor(r.siguiente() * paradas.length)]
    if (r.siguiente() >= pctErrores / 100) {
      const minuto = INICIO_SERVICIO + Math.floor(r.siguiente() * (FIN_SERVICIO - INICIO_SERVICIO))
      let ts = dia(1 + Math.floor(r.siguiente() * 7)) + minuto * 60000 + Math.floor(r.siguiente() * 60) * 1000
      while (usados.has(`${p.codigo}|${ts}`)) ts += 1000
      usados.add(`${p.codigo}|${ts}`)
      ultimo = { codigoParada: p.codigo, fecha: ts, personas: Math.min(5000, personasEn(p.capacidad, p.sector, p.tipo, minuto, 1, r.normal())), sentido: sentidoDe(p.sector, minuto, r.siguiente()) }
      return ultimo
    }
    const fecha = dia(1) + 8 * 3600000 + Math.floor(r.siguiente() * 36000) * 1000
    switch (Math.floor(r.siguiente() * 7)) {
      case 0: return { codigoParada: `TR-${90 + Math.floor(r.siguiente() * 9)}`, fecha, personas: 80, sentido: 'SN' }
      case 1: return { codigoParada: p.codigo, fecha, personas: -1 - Math.floor(r.siguiente() * 50), sentido: 'SN' }
      case 2: return { codigoParada: p.codigo, fecha, personas: 6000 + Math.floor(r.siguiente() * 4000), sentido: 'NS' }
      case 3: return { codigoParada: p.codigo, fecha: Date.now() + (2 + Math.floor(r.siguiente() * 5)) * 86400000, personas: 60, sentido: 'SN' }
      case 4: return { codigoParada: p.codigo, fecha: NaN, personas: 70, sentido: 'SN' }
      case 5: return { codigoParada: p.codigo, fecha, personas: 55, sentido: 'EO' }
      default: return ultimo ?? { codigoParada: '', fecha, personas: 40, sentido: 'SN' }
    }
  }
}

/** Reglas de ProcesadorLoteSoap: devuelve null si el registro se guarda, o { codigo, mensaje } si se rechaza. */
export function validar(reg, porCodigo, vistos) {
  if (!reg.codigoParada) return { codigo: 'PARADA_VACIA', mensaje: 'Falta el código de la parada' }
  if (!Number.isInteger(reg.personas) || reg.personas < 0 || reg.personas > 5000) return { codigo: 'PERSONAS_FUERA_DE_RANGO', mensaje: `personasEspera = ${reg.personas} (debe estar entre 0 y 5000)` }
  if (Number.isNaN(reg.fecha)) return { codigo: 'FECHA_INVALIDA', mensaje: 'fechaHora no es una fecha válida' }
  if (!['SN', 'NS'].includes(reg.sentido)) return { codigo: 'SENTIDO_INVALIDO', mensaje: `sentido = '${reg.sentido}' (debe ser SN o NS)` }
  const p = porCodigo.get(reg.codigoParada.toUpperCase())
  if (!p) return { codigo: 'PARADA_DESCONOCIDA', mensaje: `No existe la parada con código '${reg.codigoParada}'` }
  if (!p.activa) return { codigo: 'PARADA_INACTIVA', mensaje: `La parada ${p.nombre} está fuera de servicio` }
  if (reg.fecha > Date.now() + 300000) return { codigo: 'FECHA_FUTURA', mensaje: `La fecha ${new Date(reg.fecha).toLocaleString('es-EC')} está en el futuro` }
  const clave = `${p.id}|${Math.floor(reg.fecha / 1000)}`
  if (vistos.has(clave)) return { codigo: 'DUPLICADO', mensaje: `Ya llegó una lectura de ${p.nombre} con la misma fecha y hora` }
  vistos.add(clave)
  return null
}
