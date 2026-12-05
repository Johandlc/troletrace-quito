// Escala de ocupación usada en toda la app (mismo corte que NivelOcupacion.java).
export const NIVEL = {
  BAJA: { color: '#3D7BD9', fondo: '#E4EEFC', texto: 'Holgada' },
  MEDIA: { color: '#E3B505', fondo: '#FBF3D2', texto: 'Moderada' },
  ALTA: { color: '#F07D1A', fondo: '#FDEBDC', texto: 'Llena' },
  CRITICA: { color: '#E4002B', fondo: '#FCDDE3', texto: 'Saturada' },
}
export const colorPct = (pct) => (pct < 40 ? NIVEL.BAJA.color : pct < 70 ? NIVEL.MEDIA.color : pct < 100 ? NIVEL.ALTA.color : NIVEL.CRITICA.color)
export const QUITO = { azul: '#00205B', rojo: '#E4002B', oro: '#E7CD54', cielo: '#DCE6F5' }
