// ContaBus: el sistema externo simulado. Es OTRA aplicación (puerto 5174), separada del front de TroleTrace (5173).
// /ws se reenvía al backend de TroleTrace (8080) para no depender de CORS mientras se desarrolla.
import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: '../datos-carga', // sirve los CSV de ejemplo (afluencia_10000.csv, afluencia_50000.csv)
  server: {
    port: 5174,
    strictPort: true,
    proxy: { '/ws': process.env.TROLETRACE_URL ?? 'http://localhost:8080' },
  },
})
