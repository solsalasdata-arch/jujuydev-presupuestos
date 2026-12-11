import { expect, it } from 'vitest'
import { resolveAppConfig } from './appConfig'

it('no cae al demo si falta configuración en producción o Supabase se pidió explícitamente', () => {
  expect(resolveAppConfig({ PROD: true }).mode).toBe('error')
  expect(resolveAppConfig({ PROD: false, VITE_KOUNT_MODE: 'supabase' }).mode).toBe('error')
  expect(resolveAppConfig({ PROD: false }).mode).toBe('demo')
  expect(resolveAppConfig({ PROD: true, VITE_KOUNT_MODE: 'demo' }).mode).toBe('demo')
})

it('acepta la configuración pública y rechaza claves privilegiadas o incompletas', () => {
  const base = { PROD: true, VITE_SUPABASE_URL: 'https://example.supabase.co' }
  const jwt = (role: string) => `header.${btoa(JSON.stringify({ role })).replace(/=+$/, '')}.signature`
  expect(resolveAppConfig({ ...base, VITE_SUPABASE_ANON_KEY: jwt('anon') }).mode).toBe('supabase')
  expect(resolveAppConfig({ ...base, VITE_SUPABASE_ANON_KEY: 'sb_publishable_example' }).mode).toBe('supabase')
  expect(resolveAppConfig({ ...base, VITE_SUPABASE_ANON_KEY: jwt('service_role') }).mode).toBe('error')
  expect(resolveAppConfig({ ...base, VITE_SUPABASE_ANON_KEY: 'sb_secret_example' }).mode).toBe('error')
  expect(resolveAppConfig({ ...base, VITE_SUPABASE_URL: 'not-a-url', VITE_SUPABASE_ANON_KEY: jwt('anon') }).mode).toBe('error')
  expect(resolveAppConfig({ ...base, VITE_SUPABASE_URL: 'https:/example.supabase.co', VITE_SUPABASE_ANON_KEY: jwt('anon') }).mode).toBe('error')
  expect(resolveAppConfig({ ...base, VITE_SUPABASE_URL: 'https://proxy.example.com/supabase', VITE_SUPABASE_ANON_KEY: jwt('anon') }).mode).toBe('supabase')
})
