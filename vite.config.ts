import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { isPublicKey } from './src/lib/appConfig.ts'

export default defineConfig(({ mode }) => {
  const key = loadEnv(mode, process.cwd()).VITE_SUPABASE_ANON_KEY?.trim()
  if (key && !isPublicKey(key)) {
    throw new Error('VITE_SUPABASE_ANON_KEY debe ser una clave pública anon o publishable.')
  }
  return { plugins: [react(), tailwindcss()] }
})
