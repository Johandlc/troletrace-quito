// Las mismas reglas que prueban AleatorioTest.java y ModelosTest.java: el modo local y el backend
// deben dar los mismos números, así que si alguien cambia uno de los dos lados, estas pruebas fallan.
import { describe, expect, it } from 'vitest'
import { aleatorio, minutosViaje, minutosEspera, nivelDe, intensidad, minutosCaminata, costo } from '../lib/modelo'

describe('generador aleatorio (igual que Aleatorio.java)', () => {
  it('con semilla 42 da la misma secuencia que el backend', () => {
    const r = aleatorio(42)
    expect(r.siguiente()).toBeCloseTo(0.6011037519201636, 15)
    expect(r.siguiente()).toBeCloseTo(0.44829055899754167, 15)
    expect(r.siguiente()).toBeCloseTo(0.8524657934904099, 15)
  })
})

describe('modelo de viaje (igual que ModeloViaje.java)', () => {
  it('El Labrador ↔ Quitumbe en hora valle toma entre 52 y 66 minutos', () => {
    const valle = minutosViaje(20.1, 0, 33, 11 * 60, false, 30)
    expect(valle).toBeGreaterThanOrEqual(52)
    expect(valle).toBeLessThanOrEqual(66)
  })
  it('la hora pico y la lluvia alargan el viaje', () => {
    const valle = minutosViaje(20.1, 0, 33, 11 * 60, false, 30)
    const pico = minutosViaje(20.1, 0, 33, 7 * 60 + 30, false, 30)
    expect(pico).toBeGreaterThan(valle)
    expect(minutosViaje(20.1, 0, 33, 7 * 60 + 30, true, 30)).toBeGreaterThan(pico)
  })
  it('una parada saturada hace esperar más', () => {
    expect(minutosEspera(150)).toBeGreaterThan(minutosEspera(50))
  })
})

describe('demanda y niveles', () => {
  it('el sur se llena en la mañana y nadie espera fuera de servicio', () => {
    expect(intensidad('SUR', 'PARADA', 7 * 60 + 15)).toBeGreaterThan(intensidad('SUR', 'PARADA', 18 * 60))
    expect(intensidad('SUR', 'PARADA', 2 * 60)).toBe(0)
  })
  it('clasifica la ocupación como el enum NivelOcupacion', () => {
    expect(nivelDe(10)).toBe('BAJA')
    expect(nivelDe(55)).toBe('MEDIA')
    expect(nivelDe(85)).toBe('ALTA')
    expect(nivelDe(120)).toBe('CRITICA')
  })
  it('caminar 400 m toma unos 6 minutos y el costo castiga las paradas llenas', () => {
    expect(minutosCaminata(400)).toBeCloseTo(6.25, 2)
    expect(costo(30, 120, 50)).toBeGreaterThan(costo(30, 40, 50))
  })
})
