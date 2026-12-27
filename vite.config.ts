import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import { mapaReal } from './herramientas/empaquetar-mapa';

export default defineConfig({
  // Rutas relativas: el mismo paquete funciona en la raíz o en una subcarpeta (GitHub Pages).
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'] },
  plugins: [
    mapaReal(new URL('./src/epocas/creciente-fertil/mapa', import.meta.url).pathname),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'] },
      manifest: {
        id: './', name: 'Creciente', short_name: 'Creciente', lang: 'es', start_url: './', scope: './',
        description: 'Aventura en el Creciente Fértil hacia el 10.000 a. C.',
        display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'landscape',
        background_color: '#211813', theme_color: '#2b2018', categories: ['games'],
        icons: [
          { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icono-512-recorte.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
