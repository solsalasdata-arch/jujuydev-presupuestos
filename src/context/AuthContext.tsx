import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type Session } from '../lib/api'

interface AuthValue {
  ready: boolean
  session: Session | null
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    let active = true
    let request = 0
    const refresh = async () => {
      const current = ++request
      const next = await api.getSession().catch(() => null)
      if (!active || request !== current) return
      setSession((previous) => previous?.email === next?.email && previous?.isOrganizer === next?.isOrganizer ? previous : next)
      setReady(true)
    }
    const unsubscribe = api.onAuthChange(() => { void refresh() })
    void refresh()
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      session,
      async signIn(email, password) {
        setSession(await api.signIn(email, password))
      },
      async signOut() {
        await api.signOut()
        setSession(null)
      },
    }),
    [ready, session],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
