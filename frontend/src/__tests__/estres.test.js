import { describe, expect, it } from 'vitest'
import datos from '../../../database/datos/paradas-trolebus.json'
import { datosBase } from '../lib/modelo'
import { generarLecturas, resumenLecturas, validarLectura, intervalosPosibles, ejecutarEstres, enQuito, REFERENCIA, percentil } from '../lib/estres'

const { paradas } = datosBase(datos)
const ahora = Date.UTC(2026, 11, 14, 15, 44) // lunes 14 de diciembre de 2026, 10:44 en Quito

describe('prueba de estrés: datos válidos', () => {
  it.each([2000, 5000, 10000])('las %i lecturas cumplen todas las reglas y cubren la semana y las 35 paradas', (n) => {
    const l = generarLecturas(paradas, n, { semilla: 11, ahora })
    const r = resumenLecturas(l, paradas, ahora)
    expect(r.validas).toBe(n)
    expect(r.motivos).toEqual({})
    expect(r.paradas).toBe(paradas.length)
    expect(r.dias.map((d) => d.tipo)).toEqual(['LABORABLE', 'LABORABLE', 'LABORABLE', 'LABORABLE', 'LABORABLE', 'SABADO', 'DOMINGO'])
  })

  it('la semana completa reproduce la demanda oficial por tipo de día (±3 %)', () => {
    const l = generarLecturas(paradas, intervalosPosibles(paradas, ahora), { semilla: 5, ahora })
    const porDia = new Map()
    for (const x of l) { const d = enQuito(x.registradoEn).dia; porDia.set(d, (porDia.get(d) ?? 0) + x.ingresos) }
    const dias = [...porDia.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)
    const esperado = [...Array(5).fill(REFERENCIA.demanda.LABORABLE), REFERENCIA.demanda.SABADO, REFERENCIA.demanda.DOMINGO]
    dias.forEach((v, i) => expect(Math.abs(v - esperado[i]) / esperado[i]).toBeLessThan(0.03))
  })

  it('el validador rechaza lo que el backend rechaza', () => {
    const p = paradas[0]
    const base = generarLecturas(paradas, 1, { semilla: 1, ahora })[0]
    const madrugada = Date.UTC(2026, 11, 11, 7, 30) // 02:30 en Quito
    expect(validarLectura(base, paradas.find((x) => x.id === base.paradaId), ahora)).toBeNull()
    expect(validarLectura({ ...base, registradoEn: madrugada }, p, ahora).codigo).toBe('FUERA_DE_HORARIO')
    expect(validarLectura({ ...base, registradoEn: ahora + 3600000 }, p, ahora).codigo).toBe('FECHA_FUTURA')
    expect(validarLectura({ ...base, personasEspera: p.capacidad * 2 + 1 }, p, ahora).codigo).toBe('PERSONAS_FUERA_DE_RANGO')
    expect(validarLectura({ ...base, sentido: 'XX' }, p, ahora).codigo).toBe('SENTIDO_INVALIDO')
    expect(validarLectura(base, undefined, ahora).codigo).toBe('PARADA_DESCONOCIDA')
  })

  it('el ejecutor respeta la concurrencia, mide latencias y cuenta los rechazos', async () => {
    let enVuelo = 0; let maximo = 0
    const enviar = async (l) => {
      enVuelo++; maximo = Math.max(maximo, enVuelo)
      await new Promise((r) => setTimeout(r, 1))
      enVuelo--
      if (l.fila % 100 === 0) { const e = new Error('rechazada'); e.status = 422; e.data = { codigo: 'DUPLICADO' }; throw e }
    }
    const l = generarLecturas(paradas, 2000, { semilla: 2, ahora })
    const m = await ejecutarEstres(l, enviar, { concurrencia: 25 })
    expect(maximo).toBe(25)
    expect(m.peticionesOk).toBe(1980)
    expect(m.peticionesFallidas).toBe(20)
    expect(m.erroresHttp).toEqual({ 422: 20 })
    expect(m.rechazos).toEqual({ DUPLICADO: 20 })
    expect(m.latenciaP95Ms).toBeGreaterThanOrEqual(m.latenciaP50Ms)
    expect(m.histograma.reduce((s, t) => s + t.cantidad, 0)).toBe(2000)
  })

  it('percentil con el método del rango más cercano', () => {
    expect(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95)).toBe(10)
    expect(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 50)).toBe(5)
  })
})
