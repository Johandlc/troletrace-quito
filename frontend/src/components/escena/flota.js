// Simulación de la flota en la escena 3D: cada trolebús acelera, frena antes de cada parada, se detiene
// a recoger pasajeros y sigue. Las distancias están en metros reales; la escena sólo las dibuja.
// Velocidades del Trolebús de Quito: hasta ~40 km/h entre paradas, ~25 km/h de velocidad comercial.

export const V_MAX = 40 / 3.6 // m/s
export const ACELERACION = 1.0 // m/s²
export const FRENADO = 1.2 // m/s²
export const PARADA_S = 22 // s detenido en cada parada
export const V_COMERCIAL = 25 / 3.6 // m/s, para las estimaciones de llegada (igual que ModeloViaje del backend)

/**
 * Prepara un sentido del corredor: largo en metros y posición (m) de cada parada sobre la curva.
 * `metrosPorUnidad` = 100 (1 unidad de escena = 100 m).
 */
export function prepararSentido(curva, paradas, proyectar) {
  const N = 3000
  const pts = curva.getSpacedPoints(N)
  const largoU = curva.getLength()
  const largo = largoU * 100
  const sobreRuta = paradas.map((p) => {
    const [x, z] = proyectar(p.latitud, p.longitud)
    let mejor = 0; let dMin = Infinity
    for (let i = 0; i <= N; i++) {
      const d = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2
      if (d < dMin) { dMin = d; mejor = i }
    }
    return { id: p.paradaId, codigo: p.codigo, nombre: p.nombre, s: (mejor / N) * largo, x, z }
  }).sort((a, b) => a.s - b.s)
  return { curva, largo, largoU, paradas: sobreRuta }
}

/** Crea `n` unidades repartidas en el sentido, con códigos tipo "ET-07". */
export function crearUnidades(sentido, n, prefijo, inicio) {
  return Array.from({ length: n }, (_, i) => ({
    codigo: `ET-${String(inicio + i).padStart(2, '0')}`,
    prefijo,
    s: ((i + 0.15) / n) * sentido.largo,
    v: V_MAX * 0.6,
    detenido: 0,
    ultimaParada: null,
  }))
}

/** Avanza una unidad `dt` segundos de simulación. */
export function avanzar(u, sentido, dt) {
  if (u.detenido > 0) {
    u.detenido -= dt
    u.v = 0
    return
  }
  const proxima = sentido.paradas.find((p) => p.s > u.s + 0.5)
  const d = proxima ? proxima.s - u.s : sentido.largo - u.s
  // velocidad que permite frenar a tiempo: v² = 2·a·d
  const vFreno = Math.sqrt(2 * FRENADO * Math.max(0, d - 1))
  const vObjetivo = Math.min(V_MAX, vFreno)
  u.v = u.v < vObjetivo ? Math.min(vObjetivo, u.v + ACELERACION * dt) : vObjetivo
  u.s += Math.max(0.4, u.v) * dt
  if (proxima && proxima.s - u.s < 1.5) {
    u.s = proxima.s
    u.detenido = PARADA_S
    u.ultimaParada = proxima.id
  }
  if (u.s >= sentido.largo - 1) { // fin de la línea: vuelve a salir desde la cabecera
    u.s = 0
    u.detenido = PARADA_S * 2
    u.ultimaParada = null
  }
}

/** Datos del seguimiento en vivo: próxima parada, llegadas estimadas y progreso. */
export function seguimiento(u, sentido, estadoPorId) {
  const enParada = u.detenido > 0 ? sentido.paradas.find((p) => p.id === u.ultimaParada) : null
  const restantes = sentido.paradas.filter((p) => p.s > u.s + 0.5 || p === enParada)
  // La velocidad comercial (25 km/h) ya incluye las detenciones, como en el modelo del backend.
  let segundos = Math.max(0, u.detenido)
  const llegadas = restantes.map((p) => {
    const aqui = p === enParada
    if (!aqui) segundos = Math.max(0, u.detenido) + (p.s - u.s) / V_COMERCIAL
    const e = estadoPorId.get(p.id)
    return { id: p.id, nombre: p.nombre, codigo: p.codigo, metros: Math.max(0, Math.round(p.s - u.s)), minutos: aqui ? 0 : segundos / 60,
      personas: e?.personas ?? 0, ocupacionPct: e?.ocupacionPct ?? 0, nivel: e?.nivel ?? 'BAJA', x: p.x, z: p.z, enParada: aqui }
  })
  const proxima = llegadas[0] ?? null
  const carga = proxima ? estadoPorId.get(proxima.id)?.cargaUnidadPct ?? null : null
  return {
    codigo: u.codigo,
    velocidadKmh: Math.round(u.v * 3.6),
    detenido: u.detenido > 0,
    progreso: u.s / sentido.largo,
    kmRecorridos: u.s / 1000,
    kmTotales: sentido.largo / 1000,
    minutosAlFinal: llegadas.length ? llegadas[llegadas.length - 1].minutos : 0,
    cargaPct: carga,
    proxima,
    llegadas,
  }
}
