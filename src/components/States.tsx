import { AlertTriangle, Loader2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'

export function Loading({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
      <Loader2 className="animate-spin" size={18} /> {label}
    </div>
  )
}

export function PublicReportLoading() {
  return <div className="min-h-svh"><Loading /></div>
}

export function ErrorBox({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="card flex items-start gap-3 border-red-200 bg-red-50 p-4 text-sm text-red-700">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      <div className="space-y-2">
        <p role="alert">{message}</p>
        {children}
      </div>
    </div>
  )
}

export function EventLoadError({ message, retry }: { message: string; retry(): Promise<void> }) {
  const [retrying, setRetrying] = useState(false)

  return (
    <ErrorBox message={message}>
      <button
        type="button"
        className="btn-secondary"
        disabled={retrying}
        onClick={async () => {
          setRetrying(true)
          try { await retry() } finally { setRetrying(false) }
        }}
      >
        {retrying ? 'Reintentando…' : 'Reintentar'}
      </button>
    </ErrorBox>
  )
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center">
      <div className="text-slate-400">{icon}</div>
      <p className="font-medium text-slate-700">{title}</p>
      {children && <div className="text-sm text-slate-500">{children}</div>}
    </div>
  )
}
