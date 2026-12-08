import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { errorMessage } from '../lib/api'
import { CATEGORIES } from '../lib/categories'
import { todayISO } from '../lib/format'
import type { Category, Currency, Quote, QuoteInput } from '../lib/types'
import { parseAmount } from '../lib/amount'
import { Field, FormError } from './Field'

interface Props {
  eventId: string
  currency: Currency
  initial?: Quote | null
  onSubmit(input: QuoteInput): Promise<void>
  onCancel(): void
}

export function QuoteForm({ eventId, currency, initial, onSubmit, onCancel }: Props) {
  const [category, setCategory] = useState<Category>(initial?.category ?? 'coffee_break')
  const [supplier, setSupplier] = useState(initial?.supplier ?? '')
  const [item, setItem] = useState(initial?.item ?? '')
  const [amount, setAmount] = useState(initial?.amount != null ? String(initial.amount).replace('.', ',') : '')
  const [contact, setContact] = useState(initial?.contact ?? '')
  const [quotedAt, setQuotedAt] = useState(initial?.quoted_at ?? todayISO())
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    // Sin precio = presupuesto pedido, a la espera de respuesta del proveedor.
    const value = amount.trim() ? parseAmount(amount) : null
    if (!supplier.trim() || !item.trim()) return setError('Completá proveedor e ítem cotizado')
    if (value != null && (!Number.isFinite(value) || value < 0)) return setError('El monto no es válido')
    setSaving(true)
    setError(null)
    try {
      await onSubmit({
        event_id: eventId,
        category,
        supplier: supplier.trim(),
        item: item.trim(),
        amount: value == null ? null : Math.round(value * 100) / 100,
        contact: contact.trim() || null,
        quoted_at: quotedAt,
        notes: notes.trim() || null,
      })
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Categoría">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Fecha de consulta">
          <input type="date" className="input" value={quotedAt} onChange={(e) => setQuotedAt(e.target.value)} required />
        </Field>
        <Field label="Proveedor">
          <input className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Catering Andino" required />
        </Field>
        <Field label={`Precio cotizado (${currency})`}>
          <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Vacío = pedido, sin respuesta" />
        </Field>
        <Field label="Contacto" className="sm:col-span-2">
          <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="WhatsApp 388 471 3640, @instagram, email…" />
        </Field>
      </div>
      <Field label="Ítem / servicio cotizado">
        <input className="input" value={item} onChange={(e) => setItem(e.target.value)} placeholder="Almuerzo 60 viandas x 2 días" required />
      </Field>
      <Field label="Notas">
        <textarea className="input min-h-16" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Incluye bebidas, entrega 12:30 hs…" />
      </Field>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancelar
        </button>
        <button className="btn-primary" disabled={saving}>
          {saving && <Loader2 size={16} className="animate-spin" />} {initial ? 'Guardar cambios' : 'Agregar cotización'}
        </button>
      </div>
    </form>
  )
}
