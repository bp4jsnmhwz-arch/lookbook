import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig, type Plugin } from 'vite'

// Basispfad = Name des GitHub-Repositorys. Der Workflow setzt ihn automatisch.
const base = process.env.BASE_PATH ?? '/lookbook/'

/**
 * Nur im fertigen Build: Der Browser darf ausschließlich die eigene Adresse und
 * Open-Meteo ansprechen. Fotos können die App damit technisch nicht verlassen.
 */
function inhaltsRichtlinie(): Plugin {
  const regeln = [
    "default-src 'self'",
    "img-src 'self' blob: data:",
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self' blob: https://api.open-meteo.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ')
  return {
    name: 'inhaltsrichtlinie',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: regeln },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '1.0.0') },
  plugins: [
    react(),
    inhaltsRichtlinie(),
    VitePWA({
      // „prompt“: Updates laden nie von selbst neu, damit kein ungespeichertes Foto verloren geht.
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      manifest: {
        id: base,
        name: 'Lookbook',
        short_name: 'Lookbook',
        description: 'Mein persönliches Outfit-Lookbook',
        lang: 'de',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f6f7',
        theme_color: '#f6f6f7',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
