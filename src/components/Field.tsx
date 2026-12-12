import type { ReactNode } from 'react'

export function Field({ label, children, className = '', hint }: { label: string; children: ReactNode; className?: string; hint?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export function FormError({ message, id }: { message: string | null; id?: string }) {
  if (!message) return null
  return <p id={id} role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>
}
