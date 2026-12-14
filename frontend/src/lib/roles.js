// Roles de TroleTrace y qué pantallas ve cada uno.
// La regla real vive en el backend (SeguridadConfig): aquí sólo se decide qué mostrar.
//  · ADMIN (Administrador): todo el CRM.
//  · USUARIO (pasajero): lo necesario para viajar; sin registros crudos, alertas, simulación ni edición.

export const ROLES = {
  ADMIN: {
    nombre: 'Administrador',
    resumen: 'Gestiona el CRM completo: afluencia, alertas, simulación, integraciones REST y SOAP, tablas y usuarios.',
  },
  USUARIO: {
    nombre: 'Usuario',
    resumen: 'Planifica su viaje: parada recomendada, flujo del corredor, Quito en 3D y tiempos a El Labrador.',
  },
}

/** Pantallas y los roles que pueden abrirlas. */
export const PANTALLAS = {
  '/inicio': ['ADMIN', 'USUARIO'],
  '/planificar': ['ADMIN', 'USUARIO'],
  '/flujo': ['ADMIN', 'USUARIO'],
  '/corredor-3d': ['ADMIN', 'USUARIO'],
  '/rutas': ['ADMIN', 'USUARIO'],
  '/conteo': ['ADMIN'],
  '/abordaje': ['ADMIN'],
  '/reportes': ['ADMIN'],
  '/simulacion': ['ADMIN'],
  '/integraciones': ['ADMIN'],
  '/administracion': ['ADMIN'],
}

export const puedeVer = (rol, ruta) => (PANTALLAS[ruta] ?? []).includes(rol)

/** Cuentas de prueba del modo local (las mismas que crea el perfil dev del backend). */
export const CUENTAS_LOCALES = [
  { username: 'admin', password: 'Admin123!', rol: 'ADMIN', nombre: 'Administración TroleTrace', descripcion: ROLES.ADMIN.resumen },
  { username: 'usuario', password: 'Usuario123!', rol: 'USUARIO', nombre: 'Pasajera Quiteña', descripcion: ROLES.USUARIO.resumen },
]
