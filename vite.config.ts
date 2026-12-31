import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig(({ mode }) => {
  const base = loadEnv(mode, process.cwd()).VITE_BASE_PATH || '/'
  return {
    base,
    plugins: [
      react(),
      tailwind(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        scope: base,
        includeAssets: ['favicon.svg', 'icons/*.png'],
        manifest: {
          name: 'LifeTrack — Every Hour Counts',
          short_name: 'LifeTrack',
          id: base,
          scope: base,
          start_url: base,
          display: 'standalone',
          theme_color: '#116950',
          background_color: '#f6f8f6',
          icons: [
            ...[192, 512].map((n) => ({
              src: 'icons/icon-' + n + '.png',
              sizes: n + 'x' + n,
              type: 'image/png',
            })),
            { src: 'icons/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{css,html,js,svg,png,woff2}'],
          navigateFallback: base + 'index.html',
          cleanupOutdatedCaches: true,
        },
      }),
    ],
  }
})
