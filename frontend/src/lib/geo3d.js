// Geografía real de Quito para la escena 3D (three.js).
// Recuadro: del sur de Quitumbe al norte del Parque Bicentenario, y del Pichincha al borde oriental de la ciudad.
// 1 unidad de la escena = 100 m. Norte = −Z, Este = +X. Las alturas vienen del modelo digital de elevación
// (AWS Terrain Tiles / Mapzen, Copernicus-SRTM) y la textura del suelo se dibujó con datos de OpenStreetMap.
export const BB = { s: -0.335, n: -0.12, w: -78.62, e: -78.42 }
const LAT_C = (BB.s + BB.n) / 2
const LON_C = (BB.w + BB.e) / 2
const M_POR_GRADO_LAT = 110574
const M_POR_GRADO_LON = 111320 * Math.cos((LAT_C * Math.PI) / 180)
export const ANCHO = ((BB.e - BB.w) * M_POR_GRADO_LON) / 100 // ≈ 222.6
export const ALTO = ((BB.n - BB.s) * M_POR_GRADO_LAT) / 100 // ≈ 237.7
export const EXAGERACION = 1.35
export const ALTURA_BASE = 2780 // msnm del fondo del valle (≈ Av. 10 de Agosto)

export const proyectar = (lat, lon) => [((lon - LON_C) * M_POR_GRADO_LON) / 100, (-(lat - LAT_C) * M_POR_GRADO_LAT) / 100]

/** Lee la imagen de alturas (gris 0–255 = 2000–4800 msnm) y devuelve una función alturaEn(x, z) en unidades de escena. */
export async function cargarAlturas(url = '/quito/altura.png') {
  const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url })
  const c = document.createElement('canvas')
  c.width = img.width; c.height = img.height
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0)
  const datos = g.getImageData(0, 0, c.width, c.height).data
  const W = c.width; const H = c.height
  const v = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) v[i] = 2000 + (datos[i * 4] / 255) * 2800
  // la imagen tiene 256 niveles (≈ 11 m cada uno): un suavizado de caja en dos pasadas quita los "escalones"
  const tmp = new Float32Array(W * H); const R = 2
  for (let pasada = 0; pasada < 2; pasada++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0; let n = 0
      for (let k = -R; k <= R; k++) { const xx = x + k; if (xx >= 0 && xx < W) { s += v[y * W + xx]; n++ } }
      tmp[y * W + x] = s / n
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0; let n = 0
      for (let k = -R; k <= R; k++) { const yy = y + k; if (yy >= 0 && yy < H) { s += tmp[yy * W + x]; n++ } }
      v[y * W + x] = s / n
    }
  }
  const msnm = (x, z) => {
    const u = Math.min(W - 1.001, Math.max(0, ((x + ANCHO / 2) / ANCHO) * W - 0.5))
    const w = Math.min(H - 1.001, Math.max(0, ((z + ALTO / 2) / ALTO) * H - 0.5))
    const i = Math.floor(u); const j = Math.floor(w); const fx = u - i; const fy = w - j
    const a = v[j * W + i]; const b = v[j * W + i + 1]; const c2 = v[(j + 1) * W + i]; const d = v[(j + 1) * W + i + 1]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c2 * (1 - fx) * fy + d * fx * fy
  }
  return { msnm, alturaEn: (x, z) => ((msnm(x, z) - ALTURA_BASE) / 100) * EXAGERACION, W, H }
}

/** Polilínea [[lat, lon]…] → puntos 3D cada `paso` unidades, apoyados sobre el terreno. */
export function densificar(linea, alturaEn, paso = 0.5, elevar = 0.25) {
  const pts = []
  for (let k = 1; k < linea.length; k++) {
    const [ax, az] = proyectar(...linea[k - 1]); const [bx, bz] = proyectar(...linea[k])
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / paso))
    for (let s = 0; s < n; s++) { const t = s / n; const x = ax + (bx - ax) * t; const z = az + (bz - az) * t; pts.push([x, alturaEn(x, z) + elevar, z]) }
  }
  const [lx, lz] = proyectar(...linea.at(-1))
  pts.push([lx, alturaEn(lx, lz) + elevar, lz])
  return pts
}

/** Lugares emblemáticos (coordenadas de OpenStreetMap) que ayudan a ubicarse en el mapa. */
export const HITOS = [
  { id: 'panecillo', nombre: 'Virgen del Panecillo', lat: -0.22886, lon: -78.51834, tipo: 'virgen' },
  { id: 'basilica', nombre: 'Basílica del Voto Nacional', lat: -0.21484, lon: -78.50727, tipo: 'basilica' },
  { id: 'plaza-grande', nombre: 'Plaza Grande', lat: -0.22024, lon: -78.51209, tipo: 'plaza' },
  { id: 'atahualpa', nombre: 'Estadio Olímpico Atahualpa', lat: -0.17737, lon: -78.47672, tipo: 'estadio' },
  { id: 'carolina', nombre: 'Parque La Carolina', lat: -0.18436, lon: -78.48453, tipo: 'parque' },
  { id: 'bicentenario', nombre: 'Parque Bicentenario', lat: -0.14250, lon: -78.48810, tipo: 'parque' },
  { id: 'ejido', nombre: 'Parque El Ejido', lat: -0.20994, lon: -78.50111, tipo: 'parque' },
  { id: 'pichincha', nombre: 'Rucu Pichincha', lat: -0.16246, lon: -78.56614, tipo: 'cumbre' },
]
