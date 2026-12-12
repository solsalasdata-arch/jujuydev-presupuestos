import { KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Field, FormError } from '../components/Field'
import { useAuth } from '../context/AuthContext'
import { api, errorMessage } from '../lib/api'

export function OrganizerLogin() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const errorId = useId()
  const hintId = useId()
  const demo = api.mode === 'demo'

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-sm py-8">
      <div className="card space-y-5 p-6">
        <div className="space-y-2 text-center">
          <span className="bg-sol-gradient mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl text-white">
            <ShieldCheck size={24} />
          </span>
          <h1 className="text-lg font-semibold text-slate-900">Modo Organizador</h1>
          <p className="text-sm text-slate-500">
            {demo ? 'Ingresá la clave de organizador.' : 'Ingresá con tu cuenta de organizador de Supabase.'}
          </p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {!demo && (
            <Field label="Email">
              <input type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
          )}
          <Field label={demo ? 'Clave' : 'Contraseña'}>
            <input
              type="password"
              className="input"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              aria-describedby={[demo ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined}
              aria-invalid={error ? true : undefined}
            />
          </Field>
          {demo && <p id={hintId} className="text-xs text-slate-600">En modo demo la clave por defecto es «jujuydev».</p>}
          <FormError message={error} id={errorId} />
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />} Ingresar
          </button>
        </form>
      </div>
    </div>
  )
}
