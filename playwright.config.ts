import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4175'
const outDir = 'dist-e2e'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e.ts',
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
  webServer: {
    command: `npm run build -- --outDir ${outDir} && npm run preview -- --outDir ${outDir} --host 127.0.0.1 --port 4175 --strictPort`,
    url: baseURL,
    env: { VITE_KOUNT_MODE: 'demo' },
  },
})
