import { BadgeCheck, Check, Circle, ClipboardList, Copy, Hourglass, MessageCircle, Pencil, Plus, ReceiptText, Send, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api, errorMessage } from '../lib/api'
import { CATEGORIES, pricedAmounts } from '../lib/categories'
import { formatDate, formatMoney, whatsappLink } from '../lib/format'
import { quoteRequestMessage, whatsappWithText } from '../lib/quoteRequest'
import type { Currency, EventItem, Expense, Quote } from '../lib/types'
import { Modal } from './Modal'
import { QuoteForm } from './QuoteForm'
import { Empty, ErrorBox } from './States'

interface Props {
  event: EventItem
  eventId: string
  currency: Currency
  quotes: Quote[]
  expenses: Expense[]
  onChanged(): Promise<void>
  onRegisterExpense(q: Quote): void
}

export function QuotesTab({ event, eventId, currency, quotes, expenses, onChanged, onRegisterExpense }: Props) {
  const [editing, setEditing] = useState<Quote | 'new' | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  async function copyRequest(q: Quote) {
    try {
      await navigator.clipboard.writeText(quoteRequestMessage(event, q))
      setCopiedId(q.id)
      setTimeout(() => setCopiedId((c) => (c === q.id ? null : c)), 2000)
    } catch {
      setError('No se pudo copiar el mensaje al portapapeles')
    }
  }

  const groups = CATEGORIES.map((c) => {
    const qs = quotes.filter((q) => q.category === c.id)
    const priced = pricedAmounts(qs)
    return {
      ...c,
      quotes: qs,
      priced: priced.length,
      min: priced.length ? Math.min(...priced) : 0,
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

  const pending = quotes.filter((q) => q.amount == null).length

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">
          Cargá los presupuestos pedidos a cada proveedor (sin precio quedan como pendientes) y marcá el elegido por categoría.
          {pending > 0 && (
            <span className="ml-1 font-medium text-amber-700">
              {pending} pendiente{pending === 1 ? '' : 's'} de respuesta.
            </span>
          )}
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
                      {event.category_budgets?.[g.id] ? (
                        <>
                          Planificado: <strong className="text-slate-700">{formatMoney(event.category_budgets[g.id]!, currency)}</strong> ·{' '}
                        </>
                      ) : null}
                      {selected ? (
                        <>
                          Elegida: <strong className="text-slate-700">{formatMoney(selected.amount ?? 0, currency)}</strong> · Gastado real:{' '}
                          <strong className={g.spent > (selected.amount ?? 0) ? 'text-red-600' : 'text-slate-700'}>{formatMoney(g.spent, currency)}</strong>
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
                          disabled={busyId === q.id || (q.amount == null && !q.is_selected)}
                          onClick={() => run(q.id, () => api.toggleQuoteSelection(q.id))}
                          className={`btn shrink-0 justify-start px-3 py-1.5 sm:w-32 ${
                            q.is_selected
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border border-slate-300 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700'
                          }`}
                          title={q.is_selected ? 'Quitar selección' : q.amount == null ? 'Cargá el precio para poder elegirla' : 'Marcar como elegida'}
                        >
                          {q.is_selected ? <BadgeCheck size={16} /> : <Circle size={16} />}
                          {q.is_selected ? 'Elegida' : 'Elegir'}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-slate-900">
                            {q.supplier}
                            {g.priced > 1 && q.amount === g.min && (
                              <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Más barata</span>
                            )}
                          </p>
                          <p className="text-sm text-slate-600">{q.item}</p>
                          <p className="text-xs text-slate-400">
                            {q.amount == null ? 'Pedida' : 'Consultada'} el {formatDate(q.quoted_at)}
                            {q.notes ? ` · ${q.notes}` : ''}
                          </p>
                          {q.contact && (
                            <p className="text-xs text-slate-500">
                              {whatsappLink(q.contact) ? (
                                <a href={whatsappLink(q.contact)!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:underline">
                                  <MessageCircle size={12} /> {q.contact}
                                </a>
                              ) : (
                                q.contact
                              )}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 sm:justify-end">
                          {q.amount == null ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-amber-800">
                              <Hourglass size={12} /> Pendiente
                            </span>
                          ) : (
                            <span className="text-base font-semibold whitespace-nowrap text-slate-900">{formatMoney(q.amount, currency)}</span>
                          )}
                          <div className="flex gap-1">
                            {q.amount == null && whatsappLink(q.contact) && (
                              <a
                                className="btn-icon text-emerald-600"
                                title="Pedir presupuesto por WhatsApp (mensaje prearmado)"
                                href={whatsappWithText(whatsappLink(q.contact)!, quoteRequestMessage(event, q))}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <Send size={15} />
                              </a>
                            )}
                            {q.amount == null && (
                              <button type="button" className="btn-icon" title="Copiar mensaje para pedir presupuesto" onClick={() => void copyRequest(q)}>
                                {copiedId === q.id ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-icon text-violet-600"
                              title={q.amount == null ? 'Cargá el precio antes de registrar el gasto' : 'Registrar gasto con esta cotización'}
                              disabled={q.amount == null}
                              onClick={() => onRegisterExpense(q)}
                            >
                              <ReceiptText size={16} />
                            </button>
                            <button type="button" className="btn-icon" title="Editar" onClick={() => setEditing(q)}>
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon hover:text-red-600"
                              title="Eliminar"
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
