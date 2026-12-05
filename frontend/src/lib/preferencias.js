// Preferencias: paradas favoritas (en la base, vía el store) y si la cuenta ya vio la bienvenida (en este navegador).
import { useStore } from '@/store'

const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* modo privado */ } }

/** Paradas favoritas de la cuenta (guardadas en PostgreSQL, tabla parada_favorita). */
export function useFavoritas() {
  const { favoritas, esFavorita, alternarFavorita } = useStore()
  return { ids: favoritas, esFavorita, alternar: alternarFavorita }
}

export const bienvenidaVista = (username) => leer(`troletrace.bienvenida.${username}`, false)
export const marcarBienvenida = (username) => guardar(`troletrace.bienvenida.${username}`, true)
