import { BadgeCheck, Circle, ClipboardList, Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api, errorMessage } from '../lib/api'
import { CATEGORIES } from '../lib/categories'
import { formatDate, formatMoney } from '../lib/format'
import type { Currency, Expense, Quote } from '../lib/types'
import { Modal } from './Modal'
import { QuoteForm } from './QuoteForm'
import { Empty, ErrorBox } from './States'

interface Props {
  eventId: string
  currency: Currency
  quotes: Quote[]
  expenses: Expense[]
  onChanged(): Promise<void>
  onRegisterExpense(q: Quote): void
}

export function QuotesTab({ eventId, currency, quotes, expenses, onChanged, onRegisterExpense }: Props) {
  const [editing, setEditing] = useState<Quote | 'new' | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const groups = CATEGORIES.map((c) => {
    const qs = quotes.filter((q) => q.category === c.id)
    return {
      ...c,
      quotes: qs,
      min: qs.length ? Math.min(...qs.map((q) => q.amount)) : 0,
      spent: expenses.filter((x) => x.category === c.id).reduce((s, x) => s + x.amount, 0),
    }
  })

  async function run(id: string, fn: () => Promise<void>) {
    setBusyId(id)
    setError(null)
    try {
      await fn()
      await onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          Cargá los precios consultados a cada proveedor antes del evento y marcá el elegido por categoría.
        </p>
        <button type="button" className="btn-primary shrink-0" onClick={() => setEditing('new')}>
          <Plus size={16} /> Nueva cotización
        </button>
      </div>
      {error && <ErrorBox message={error} />}

      {quotes.length === 0 ? (
        <Empty icon={<ClipboardList size={32} />} title="Sin cotizaciones todavía">
          Agregá al menos dos presupuestos por rubro para poder compararlos.
        </Empty>
      ) : (
        <div className="space-y-4">
          {groups
            .filter((g) => g.quotes.length)
            .map((g) => {
              const selected = g.quotes.find((q) => q.is_selected)
              return (
                <section key={g.id} className="card overflow-hidden">
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />
                      {g.label}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {selected ? (
                        <>
                          Elegida: <strong className="text-slate-700">{formatMoney(selected.amount, currency)}</strong> · Gastado real:{' '}
                          <strong className={g.spent > selected.amount ? 'text-red-600' : 'text-slate-700'}>{formatMoney(g.spent, currency)}</strong>
                        </>
                      ) : (
                        'Sin cotización elegida'
                      )}
                    </p>
                  </header>
                  <ul className="divide-y divide-slate-100">
                    {g.quotes.map((q) => (
                      <li key={q.id} className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center ${q.is_selected ? 'bg-emerald-50/60' : ''}`}>
                        <button
                          type="button"
                          disabled={busyId === q.id}
                          onClick={() => run(q.id, () => api.toggleQuoteSelection(q.id))}
                          className={`btn shrink-0 justify-start px-3 py-1.5 sm:w-32 ${
                            q.is_selected
                              ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                              : 'border border-slate-300 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700'
                          }`}
                          title={q.is_selected ? 'Quitar selección' : 'Marcar como elegida'}
                          aria-pressed={q.is_selected}
                        >
                          {q.is_selected ? <BadgeCheck size={16} /> : <Circle size={16} />}
                          {q.is_selected ? 'Elegida' : 'Elegir'}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-slate-900">
                            {q.supplier}
                            {g.quotes.length > 1 && q.amount === g.min && (
                              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Más barata</span>
                            )}
                          </p>
                          <p className="text-sm text-slate-600">{q.item}</p>
                          <p className="text-xs text-slate-600">
                            Consultada el {formatDate(q.quoted_at)}
                            {q.notes ? ` · ${q.notes}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 sm:justify-end">
                          <span className="text-base font-semibold whitespace-nowrap text-slate-900">{formatMoney(q.amount, currency)}</span>
                          <div className="flex gap-1">
                            <button type="button" className="btn-icon text-violet-600" aria-label={`Registrar gasto con la cotización de ${q.supplier}`} onClick={() => onRegisterExpense(q)}>
                              <ReceiptText size={16} />
                            </button>
                            <button type="button" className="btn-icon" aria-label={`Editar cotización de ${q.supplier}`} onClick={() => setEditing(q)}>
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon hover:text-red-600"
                              aria-label={`Eliminar cotización de ${q.supplier}`}
                              disabled={busyId === q.id}
                              onClick={() => confirm(`¿Eliminar la cotización de ${q.supplier}?`) && run(q.id, () => api.deleteQuote(q.id))}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nueva cotización' : 'Editar cotización'}>
        {editing !== null && (
          <QuoteForm
            eventId={eventId}
            currency={currency}
            initial={editing === 'new' ? null : editing}
            onCancel={() => setEditing(null)}
            onSubmit={async (input) => {
              if (editing === 'new') await api.createQuote(input)
              else await api.updateQuote(editing.id, input)
              await onChanged()
              setEditing(null)
            }}
          />
        )}
      </Modal>
    </div>
  )
}
