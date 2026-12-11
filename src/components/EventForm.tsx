import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { errorMessage } from '../lib/api'
import type { Currency, EventInput, EventItem } from '../lib/types'
import { parseAmount } from '../lib/amount'
import { Field, FormError } from './Field'

const CURRENCIES: Currency[] = ['ARS', 'USD', 'USDC', 'SOL']

interface Props {
  initial?: EventItem | null
  currencyLocked?: boolean
  submitLabel: string
  onSubmit(input: EventInput): Promise<void>
  onCancel?(): void
}

export function EventForm({ initial, currencyLocked = false, submitLabel, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [startDate, setStartDate] = useState(initial?.start_date ?? '')
  const [endDate, setEndDate] = useState(initial?.end_date ?? '')
  const [sponsor, setSponsor] = useState(initial?.sponsor_name ?? '')
  const [budget, setBudget] = useState(initial ? String(initial.sponsor_budget).replace('.', ',') : '')
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? 'ARS')
  const [isPublic, setIsPublic] = useState(initial?.is_public ?? false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const amount = budget.trim() === '' ? 0 : parseAmount(budget)
    if (!name.trim()) return setError('El nombre es obligatorio')
    if (!Number.isFinite(amount) || amount < 0) return setError('El monto del sponsor no es válido')
    if (startDate && endDate && endDate < startDate) return setError('La fecha de fin no puede ser anterior al inicio')
    setSaving(true)
    setError(null)
    try {
      await onSubmit({
        name: name.trim(),
        description: description.trim() || null,
        location: location.trim() || null,
        start_date: startDate || null,
        end_date: endDate || null,
        sponsor_name: sponsor.trim() || null,
        sponsor_budget: Math.round(amount * 100) / 100,
        currency: currencyLocked && initial ? initial.currency : currency,
        is_public: isPublic,
      })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nombre del evento">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Hackathon D3 Pack con Solana" required />
      </Field>
      <Field label="Descripción">
        <textarea className="input min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Lugar" className="sm:col-span-1">
          <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="San Salvador de Jujuy" />
        </Field>
        <Field label="Inicio">
          <input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field label="Fin">
          <input type="date" className="input" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Sponsor">
          <input className="input" value={sponsor} onChange={(e) => setSponsor(e.target.value)} placeholder="Solana Foundation" />
        </Field>
        <Field label="Monto del sponsor">
          <input className="input" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="1.500.000" />
        </Field>
        <Field label="Moneda">
          <select
            className="input"
            value={currencyLocked && initial ? initial.currency : currency}
            disabled={currencyLocked}
            onChange={(e) => setCurrency(e.target.value as Currency)}
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {currencyLocked && <span className="text-xs text-slate-600">No se puede cambiar la moneda si hay cotizaciones o gastos.</span>}
        </Field>
      </div>
      <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-violet-600" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
        <span className="text-sm">
          <span className="font-medium text-slate-900">Publicar en modo transparencia</span>
          <span className="block text-slate-500">Cualquiera podrá ver el resumen, las cotizaciones y los gastos. Las boletas y notas internas no se publican.</span>
        </span>
      </label>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button className="btn-primary" disabled={saving}>
          {saving && <Loader2 size={16} className="animate-spin" />} {submitLabel}
        </button>
      </div>
    </form>
  )
}
