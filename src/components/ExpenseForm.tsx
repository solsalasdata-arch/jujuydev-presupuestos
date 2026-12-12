import { Camera, Loader2, Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { useReceiptFile } from '../hooks/useReceiptFile'
import { errorMessage } from '../lib/api'
import { CATEGORIES } from '../lib/categories'
import { formatMoney, todayISO } from '../lib/format'
import type { Category, Currency, Expense, ExpenseInput, Quote, ReceiptChange } from '../lib/types'
import { parseAmount } from '../lib/amount'
import { receiptAccept, validateReceipt } from '../lib/receiptValidation'
import { Field, FormError } from './Field'

export interface ExpenseDraft {
  supplier?: string
  category?: Category
  description?: string
  amount?: number
  quote_id?: string | null
}

interface Props {
  eventId: string
  currency: Currency
  quotes: Quote[]
  initial?: Expense | null
  draft?: ExpenseDraft | null
  onSubmit(input: ExpenseInput, receipt: ReceiptChange): Promise<void>
  onCancel(): void
}

export function ExpenseForm({ eventId, currency, quotes, initial, draft, onSubmit, onCancel }: Props) {
  const [date, setDate] = useState(initial?.expense_date ?? todayISO())
  const [supplier, setSupplier] = useState(initial?.supplier ?? draft?.supplier ?? '')
  const [category, setCategory] = useState<Category>(initial?.category ?? draft?.category ?? 'coffee_break')
  const [description, setDescription] = useState(initial?.description ?? draft?.description ?? '')
  const [amount, setAmount] = useState(
    initial ? String(initial.amount).replace('.', ',') : draft?.amount != null ? String(draft.amount).replace('.', ',') : '',
  )
  const [quoteId, setQuoteId] = useState<string>(initial?.quote_id ?? draft?.quote_id ?? '')
  const [attachment, setAttachment] = useState<{ file: File; url: string } | null>(null)
  const file = attachment?.file
  const [removeExisting, setRemoveExisting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [receiptError, setReceiptError] = useState<string | null>(null)
  const receiptErrorId = useId()
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (attachment) return () => URL.revokeObjectURL(attachment.url)
  }, [attachment])

  function chooseFile(file: File | undefined) {
    if (!file) return
    const reason = validateReceipt(file)
    setReceiptError(reason)
    if (!reason) setAttachment({ file, url: URL.createObjectURL(file) })
  }

  const categoryQuotes = useMemo(() => quotes.filter((q) => q.category === category), [quotes, category])
  const existingPath = !removeExisting ? initial?.receipt_path ?? null : null
  const existing = useReceiptFile(existingPath)
  const shownUrl = attachment?.url ?? existing?.url
  const shownIsPdf = file ? file.type === 'application/pdf' : existing?.pdf

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = parseAmount(amount)
    if (!supplier.trim()) return setError('Indicá el proveedor')
    if (!Number.isFinite(value) || value <= 0) return setError('El monto debe ser mayor a 0')
    if (receiptError && !file && !existingPath) return
    setSaving(true)
    setError(null)
    try {
      await onSubmit(
        {
          event_id: eventId,
          expense_date: date,
          supplier: supplier.trim(),
          category,
          description: description.trim() || null,
          amount: Math.round(value * 100) / 100,
          quote_id: categoryQuotes.some((q) => q.id === quoteId) ? quoteId : null,
        },
        { file: file ?? null, remove: removeExisting && !file },
      )
    } catch (err) {
      setError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <Field label="Categoría">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Proveedor">
          <input className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Panadería El Molino" required />
        </Field>
        <Field label={`Monto (${currency})`}>
          <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="92.000" required />
        </Field>
      </div>
      <Field label="Descripción">
        <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Coffee break día 1" />
      </Field>
      {categoryQuotes.length > 0 && (
        <Field label="Cotización asociada (opcional)">
          <select className="input" value={quoteId} onChange={(e) => setQuoteId(e.target.value)}>
            <option value="">— Ninguna —</option>
            {categoryQuotes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.is_selected ? '★ ' : ''}
                {q.supplier} · {q.item} · {formatMoney(q.amount, currency)}
              </option>
            ))}
          </select>
        </Field>
      )}

      <div>
        <span className="label">Foto de la boleta</span>
        {file || existingPath ? (
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
            {shownIsPdf ? (
              <div className="flex h-24 w-20 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-500">PDF</div>
            ) : shownUrl ? (
              <img src={shownUrl} alt="Vista previa de la boleta" className="h-24 w-20 rounded-lg border border-slate-200 object-cover" />
            ) : null}
            <div className="flex-1 space-y-2 text-sm">
              <p className="text-slate-600">{file ? file.name : 'Boleta actual'}</p>
              {existingPath && !shownUrl && <p className="text-slate-600">{existing ? 'No se pudo cargar la vista previa.' : 'Cargando boleta…'}</p>}
              <div className="flex flex-wrap gap-2">
                <label className="btn-secondary cursor-pointer py-1.5 focus-within:outline-2 focus-within:outline-offset-2">
                  <Camera size={15} /> Reemplazar
                  <input type="file" accept={receiptAccept} className="sr-only" aria-describedby={receiptError ? receiptErrorId : undefined} aria-invalid={receiptError ? true : undefined} onChange={(e) => { chooseFile(e.target.files?.[0]); e.target.value = '' }} />
                </label>
                <button
                  type="button"
                  className="btn-danger py-1.5"
                  onClick={() => {
                    setReceiptError(null)
                    if (file) setAttachment(null)
                    else setRemoveExisting(true)
                  }}
                >
                  <Trash2 size={15} /> Quitar
                </button>
              </div>
            </div>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-600 transition hover:border-violet-400 hover:bg-violet-50/40 focus-within:outline-2 focus-within:outline-offset-2">
            <Camera size={22} className="text-violet-500" />
            <span>
              <span className="font-medium text-violet-700">Sacá o elegí una foto</span> de la boleta física
            </span>
            <span className="text-xs">JPG, PNG, WebP, HEIC, HEIF o PDF · máximo 10 MB</span>
            <input type="file" accept={receiptAccept} className="sr-only" aria-describedby={receiptError ? receiptErrorId : undefined} aria-invalid={receiptError ? true : undefined} onChange={(e) => { chooseFile(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        )}
      </div>
      <FormError message={receiptError} id={receiptErrorId} />
      {receiptError && !file && !existingPath && (
        <button type="button" className="btn-secondary" onClick={() => setReceiptError(null)}>Continuar sin comprobante</button>
      )}

      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancelar
        </button>
        <button className="btn-primary" disabled={saving}>
          {saving && <Loader2 size={16} className="animate-spin" />} {initial ? 'Guardar cambios' : 'Registrar gasto'}
        </button>
      </div>
    </form>
  )
}
