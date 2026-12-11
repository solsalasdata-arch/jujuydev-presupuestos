type Variables = {
  PROD: boolean
  VITE_KOUNT_MODE?: string
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
}

export function resolveAppConfig(env: Variables) {
  const url = env.VITE_SUPABASE_URL?.trim() ?? ''
  const key = env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  const mode = env.VITE_KOUNT_MODE?.trim() || (env.PROD || url || key ? 'supabase' : 'demo')
  if (mode === 'demo') return { mode } as const
  if (mode !== 'supabase') return { mode: 'error', message: 'VITE_KOUNT_MODE debe ser supabase o demo.' } as const

  const endpoint = parseUrl(url)
  const validEndpoint = endpoint && ['http:', 'https:'].includes(endpoint.protocol) &&
    !endpoint.hostname.includes('xxxxxxxx') && !endpoint.username && !endpoint.password &&
    !endpoint.search && !endpoint.hash && endpoint.pathname === '/'

  if (!validEndpoint || !isPublicKey(key)) {
    return {
      mode: 'error',
      message: 'Configurá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (anon o publishable) para este despliegue.',
    } as const
  }
  return { mode, url, key } as const
}

function parseUrl(value: string) {
  try {
    return new URL(value)
  } catch {
    return null
  }
}

export function isPublicKey(key: string) {
  if (/^sb_publishable_[\w-]+$/.test(key)) return true
  const parts = key.split('.')
  if (parts.length !== 3 || parts.some((part) => !/^[\w-]+$/.test(part))) return false
  try {
    return JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'
  } catch {
    return false
  }
}
