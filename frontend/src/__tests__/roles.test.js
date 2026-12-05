import { describe, expect, it } from 'vitest'
import { PANTALLAS, puedeVer } from '../lib/roles'

describe('roles', () => {
  it('el usuario ve sólo las pantallas de pasajero', () => {
    for (const r of ['/inicio', '/planificar', '/flujo', '/corredor-3d', '/rutas']) expect(puedeVer('USUARIO', r)).toBe(true)
    for (const r of ['/conteo', '/reportes', '/simulacion', '/integraciones', '/administracion']) expect(puedeVer('USUARIO', r)).toBe(false)
  })
  it('el administrador ve todo', () => {
    for (const r of Object.keys(PANTALLAS)) expect(puedeVer('ADMIN', r)).toBe(true)
  })
  it('una ruta desconocida no se muestra a nadie', () => {
    expect(puedeVer('ADMIN', '/no-existe')).toBe(false)
  })
})
