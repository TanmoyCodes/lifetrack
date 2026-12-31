import { defineConfig } from '@playwright/test'
const cloud = process.env.VITE_EMULATORS === 'true'
const url = 'http://127.0.0.1:4173/lifetrack/'
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 180000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: {
    actionTimeout: 25000,
    baseURL: url,
    viewport: { width: 390, height: 844 },
    launchOptions: { executablePath: process.env.CHROME },
    trace: cloud ? 'off' : 'retain-on-failure',
  },
  webServer: {
    command: cloud
      ? 'npm run preview -- --host 127.0.0.1 --port 4173 --base /lifetrack/ --outDir dist-emu'
      : 'npm run preview -- --host 127.0.0.1 --port 4173 --base /lifetrack/',
    url,
    timeout: 120000,
  },
})
