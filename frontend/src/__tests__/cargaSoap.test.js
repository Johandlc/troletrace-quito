import { describe, expect, it } from 'vitest'
import { generador, validar } from '../lib/cargaSoap'

const paradas = [
  { id: 1, codigo: 'TR-01', nombre: 'El Labrador', capacidad: 400, sector: 'NORTE', tipo: 'TERMINAL', activa: true },
  { id: 2, codigo: 'TR-02', nombre: 'Jipijapa', capacidad: 220, sector: 'NORTE', tipo: 'PARADA', activa: true },
]
const porCodigo = new Map(paradas.map((p) => [p.codigo, p]))

describe('carga SOAP simulada', () => {
  it('sin errores a propósito, todo se guarda', () => {
    const sig = generador(paradas, 0, 7); const vistos = new Set()
    const malos = Array.from({ length: 2000 }, () => validar(sig(), porCodigo, vistos)).filter(Boolean)
    expect(malos).toHaveLength(0)
  })
  it('con 10 % de errores, guardados + rechazados = total y cada rechazo trae motivo', () => {
    const sig = generador(paradas, 10, 11); const vistos = new Set()
    const r = Array.from({ length: 5000 }, () => validar(sig(), porCodigo, vistos))
    const rech = r.filter(Boolean)
    expect(rech.length).toBeGreaterThan(350)
    expect(rech.length).toBeLessThan(650)
    expect(rech.every((e) => e.codigo && e.mensaje)).toBe(true)
  })
  it('rechaza parada desconocida, personas fuera de rango y fecha futura', () => {
    const v = new Set()
    expect(validar({ codigoParada: 'TR-99', fecha: Date.now() - 1e6, personas: 5, sentido: 'SN' }, porCodigo, v).codigo).toBe('PARADA_DESCONOCIDA')
    expect(validar({ codigoParada: 'TR-01', fecha: Date.now() - 1e6, personas: -2, sentido: 'SN' }, porCodigo, v).codigo).toBe('PERSONAS_FUERA_DE_RANGO')
    expect(validar({ codigoParada: 'TR-01', fecha: Date.now() + 864e5, personas: 5, sentido: 'SN' }, porCodigo, v).codigo).toBe('FECHA_FUTURA')
  })
})
