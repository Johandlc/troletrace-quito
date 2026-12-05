// Modo claro / oscuro / según el sistema. Se guarda en el navegador y se aplica a Tailwind (.dark),
// Mantine (esquema de color) y MUI (paleta), para que las tres librerías cambien a la vez.
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { MantineProvider, createTheme } from '@mantine/core'
import { ThemeProvider, createTheme as createMuiTheme } from '@mui/material/styles'

const quito = ['#e8edf7', '#c9d4ea', '#a2b4d9', '#7690c4', '#4e6fb0', '#2f55a0', '#1d4291', '#0f3280', '#00205B', '#001640']
const mantine = createTheme({ primaryColor: 'quito', colors: { quito }, fontFamily: 'Public Sans Variable, system-ui, sans-serif', headings: { fontFamily: 'Bricolage Grotesque Variable, sans-serif' }, defaultRadius: 'md' })
const CLAVE = 'troletrace.tema'
const Ctx = createContext({ tema: 'sistema', oscuro: false, setTema: () => {} })

export function TemaProvider({ children }) {
  const [tema, setTema] = useState(() => localStorage.getItem(CLAVE) ?? 'sistema')
  const [sistemaOscuro, setSistemaOscuro] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const f = (e) => setSistemaOscuro(e.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  const oscuro = tema === 'oscuro' || (tema === 'sistema' && sistemaOscuro)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', oscuro)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#0B1426' : '#00205B')
    try { localStorage.setItem(CLAVE, tema) } catch { /* modo privado */ }
  }, [oscuro, tema])
  const mui = useMemo(() => createMuiTheme({
    palette: { mode: oscuro ? 'dark' : 'light', primary: { main: oscuro ? '#8FB0F2' : '#00205B' }, secondary: { main: '#E7CD54' }, error: { main: '#E4002B' },
      ...(oscuro ? { background: { default: '#0B1426', paper: '#111D36' } } : {}) },
    typography: { fontFamily: 'Public Sans Variable, system-ui, sans-serif', button: { textTransform: 'none', fontWeight: 700 } },
    shape: { borderRadius: 12 },
  }), [oscuro])
  const valor = useMemo(() => ({ tema, oscuro, setTema }), [tema, oscuro])
  return (
    <Ctx.Provider value={valor}>
      <MantineProvider theme={mantine} forceColorScheme={oscuro ? 'dark' : 'light'}>
        <ThemeProvider theme={mui}>{children}</ThemeProvider>
      </MantineProvider>
    </Ctx.Provider>
  )
}

export const useTema = () => useContext(Ctx)
