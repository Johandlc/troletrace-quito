import { describe, expect, it } from 'vitest'
import { avanzar, seguimiento, V_MAX, PARADA_S } from '../components/escena/flota'

// Un "sentido" de 2 km con paradas a 500, 1200 y 1900 m.
const sentido = { largo: 2000, paradas: [{ id: 1, nombre: 'A', s: 500 }, { id: 2, nombre: 'B', s: 1200 }, { id: 3, nombre: 'C', s: 1900 }] }
const unidad = () => ({ codigo: 'ET-01', s: 0, v: 0, detenido: 0, ultimaParada: null })

describe('simulación de la flota', () => {
  it('nunca supera los 40 km/h y se detiene en la primera parada', () => {
    const u = unidad()
    let maxV = 0
    for (let t = 0; t < 600 && u.ultimaParada !== 1; t++) { avanzar(u, sentido, 0.5); maxV = Math.max(maxV, u.v) }
    expect(maxV).toBeLessThanOrEqual(V_MAX + 1e-9)
    expect(u.ultimaParada).toBe(1)
    expect(u.s).toBe(500)
    expect(u.detenido).toBe(PARADA_S)
  })
  it('estima la llegada a las próximas paradas en orden', () => {
    const u = { ...unidad(), s: 300, v: 10 }
    const info = seguimiento(u, sentido, new Map())
    expect(info.llegadas.map((p) => p.nombre)).toEqual(['A', 'B', 'C'])
    expect(info.llegadas[1].minutos).toBeGreaterThan(info.llegadas[0].minutos)
    expect(info.progreso).toBeCloseTo(0.15, 5)
  })
})
