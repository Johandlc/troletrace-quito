import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

// dev: /api y /ws → Spring Boot (8080), así la sesión y el SOAP funcionan sin CORS.
// build: genera frontend/dist (se sirve aparte o se copia a backend/src/main/resources/static).
// fs.allow '..' permite importar database/datos/paradas-trolebus.json (mismo dato que la migración V2).
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // App instalable (PWA): ícono en la pantalla de inicio, abre sin barra del navegador y carga sin red
    // la interfaz ya visitada. Los datos (/api) nunca se guardan en caché: siempre vienen del backend.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'TroleTrace · Trolebús de Quito',
        short_name: 'TroleTrace',
        description: '¿A qué parada del Trolebús te conviene ir? Afluencia en vivo, rutas y tiempos a El Labrador.',
        lang: 'es-EC',
        start_url: '/#/inicio',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#00205B',
        theme_color: '#00205B',
        categories: ['travel', 'navigation'],
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: '¿A qué parada voy?', url: '/#/planificar', icons: [{ src: '/icono-192.png', sizes: '192x192' }] },
          { name: 'Flujo de personas', url: '/#/flujo', icons: [{ src: '/icono-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['quito/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api/, /^\/ws/, /^\/swagger/, /^\/v3/],
        runtimeCaching: [
          { urlPattern: ({ url }) => url.pathname.startsWith('/quito/'), handler: 'CacheFirst', options: { cacheName: 'mapa-quito', expiration: { maxEntries: 10 } } },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8080', '/ws': 'http://localhost:8080', '/swagger-ui': 'http://localhost:8080', '/v3': 'http://localhost:8080' },
    fs: { allow: ['..'] },
  },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2500 },
  test: { environment: 'node', include: ['src/**/*.test.js'] },
})
