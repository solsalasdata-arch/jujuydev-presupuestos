import { BadgeCheck } from 'lucide-react'
import { CATEGORIES, pricedAmounts } from '../lib/categories'
import { formatDate, formatMoney } from '../lib/format'
import type { Currency, Quote } from '../lib/types'

/** Vista de solo lectura: cotizaciones consultadas por categoría. */
export function QuotesOverview({ quotes, currency }: { quotes: Quote[]; currency: Currency }) {
  const groups = CATEGORIES.map((c) => ({ ...c, quotes: quotes.filter((q) => q.category === c.id) })).filter((g) => g.quotes.length)
  if (!groups.length) return null
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {groups.map((g) => {
        const priced = pricedAmounts(g.quotes)
        const min = priced.length ? Math.min(...priced) : 0
        return (
          <div key={g.id} className="card min-w-0 p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />
              {g.label}
              <span className="text-xs font-normal text-slate-500">
                · {g.quotes.length} cotización{g.quotes.length === 1 ? '' : 'es'}
              </span>
            </h4>
            <ul className="space-y-2">
              {g.quotes.map((q) => (
                <li
                  key={q.id}
                  className={`flex items-start justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                    q.is_selected ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-medium text-slate-900">
                      {q.supplier}
                      {q.is_selected && <BadgeCheck size={15} className="text-emerald-600" aria-label="Elegida" />}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {q.item} · {formatDate(q.quoted_at)}
                    </p>
                  </div>
                  <div className="text-right whitespace-nowrap">
                    {q.amount == null ? (
                      <p className="text-xs font-medium text-amber-700">Pendiente</p>
                    ) : (
                      <p className="font-semibold text-slate-900">{formatMoney(q.amount, currency)}</p>
                    )}
                    {priced.length > 1 && q.amount === min && <p className="text-[11px] font-medium text-emerald-700">Más barata</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
