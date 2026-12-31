import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
const result = await build({
  mode: 'portable',
  envFile: false,
  configFile: false,
  publicDir: false,
  base: './',
  plugins: [
    react(),
    tailwind(),
    {
      name: 'file-only',
      resolveId(id) {
        if (id.endsWith('/services/firebase')) return 'virtual:offline'
        if (id === 'virtual:pwa-register') return id
      },
      load(id) {
        if (id === 'virtual:offline' || id.endsWith('/services/firebase.ts'))
          return 'export const cloud=undefined,observe=undefined,reset=undefined,login=undefined,logout=undefined,google=undefined,needsPassword=undefined,removeAccount=undefined'
        if (id === 'virtual:pwa-register') return 'export const registerSW=()=>()=>{}'
      },
    },
  ],
  build: {
    write: false,
    assetsInlineLimit: 100000,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const out = result.output
const icon =
  'data:image/svg+xml;base64,' + (await readFile('public/favicon.svg')).toString('base64')
const js = out
  .find((x) => x.type === 'chunk' && x.isEntry)
  .code.replaceAll('__PORTABLE_LOGO__', icon)
  .replaceAll(/<\/script/gi, '<\\/script')
const css = out.find((x) => x.fileName.endsWith('.css')).source
const html =
  '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>LifeTrack · Device only</title><link rel="icon" href="' +
  icon +
  '"><style>' +
  css +
  '</style></head><body><div id="root"></div><script type="module">' +
  js +
  '</script></body></html>'
await mkdir('portable', { recursive: true })
await writeFile('portable/LifeTrack.html', html)
