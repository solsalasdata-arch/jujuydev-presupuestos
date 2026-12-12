import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { isPublicKey, resolveAppConfig } from './src/lib/appConfig.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const key = env.VITE_SUPABASE_ANON_KEY?.trim()
  if (key && !isPublicKey(key)) {
    throw new Error('VITE_SUPABASE_ANON_KEY debe ser una clave pública anon o publishable.')
  }
  const config = resolveAppConfig({ ...env, PROD: true })
  const endpoint = config.mode === 'supabase' ? new URL(config.url) : null
  const socket = endpoint ? `${endpoint.protocol === 'https:' ? 'wss' : 'ws'}://${endpoint.host}` : null
  const connections = endpoint ? ` ${endpoint.origin} ${socket}` : config.mode === 'demo' ? ' data:' : ''
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'kount-content-security-policy',
        apply: 'build',
        transformIndexHtml: {
          order: 'pre',
          handler() {
            return [{
              tag: 'meta',
              injectTo: 'head-prepend',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content: [
                  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
                  "img-src 'self' data: blob:", "font-src 'self'", `connect-src 'self'${connections}`,
                  "object-src 'none'", "base-uri 'none'", "form-action 'self'",
                ].join('; '),
              },
            }]
          },
        },
      },
    ],
  }
})
