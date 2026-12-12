import { ImageIcon, Pencil, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CATEGORIES } from '../lib/categories'
import { formatDate, formatMoney } from '../lib/format'
import type { Category, Currency, Expense, PublicExpense } from '../lib/types'
import { CategoryBadge } from './CategoryBadge'

interface Props<T> {
  expenses: T[]
  currency: Currency
  onViewReceipt?(e: T): void
  onEdit?(e: T): void
  onDelete?(e: T): void
}

export function ExpensesTable<T extends PublicExpense & Partial<Pick<Expense, 'receipt_path'>>>({
  expenses, currency, onViewReceipt, onEdit, onDelete,
}: Props<T>) {
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [query, setQuery] = useState('')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return expenses.filter(
      (e) =>
        (category === 'all' || e.category === category) &&
        (!q || e.supplier.toLowerCase().includes(q) || (e.description ?? '').toLowerCase().includes(q)),
    )
  }, [expenses, category, query])
  const total = rows.reduce((s, e) => s + e.amount, 0)
  const editable = Boolean(onEdit || onDelete)
  const extraColumns = Number(editable) + Number(Boolean(onViewReceipt))

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          <FilterChip active={category === 'all'} onClick={() => setCategory('all')}>
            Todas
          </FilterChip>
          {CATEGORIES.map((c) => (
            <FilterChip key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>
              {c.label}
            </FilterChip>
          ))}
        </div>
        <label className="relative sm:w-64">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input type="search" className="input pl-9" aria-label="Buscar proveedor o detalle" placeholder="Buscar proveedor o detalle" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <div className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-600" tabIndex={0} role="region" aria-label="Tabla de gastos">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-slate-50 text-left text-xs tracking-wide text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Fecha</th>
              <th className="px-4 py-3 font-medium">Proveedor</th>
              <th className="px-4 py-3 font-medium">Categoría</th>
              <th className="px-4 py-3 font-medium">Detalle</th>
              <th className="px-4 py-3 text-right font-medium">Monto</th>
              {onViewReceipt && <th className="px-4 py-3 text-center font-medium">Boleta</th>}
              {editable && <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && (
              <tr>
                <td colSpan={5 + extraColumns} className="px-4 py-10 text-center text-slate-500">
                  No hay gastos para mostrar.
                </td>
              </tr>
            )}
            {rows.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{formatDate(e.expense_date)}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{e.supplier}</td>
                <td className="px-4 py-3">
                  <CategoryBadge category={e.category} />
                </td>
                <td className="max-w-xs px-4 py-3 text-slate-600">{e.description || '—'}</td>
                <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-slate-900">{formatMoney(e.amount, currency)}</td>
                {onViewReceipt && (
                  <td className="px-4 py-3 text-center">
                    {e.receipt_path ? (
                      <button type="button" className="btn-icon text-violet-600" onClick={() => onViewReceipt(e)} aria-label={`Ver boleta de ${e.supplier}`}>
                        <ImageIcon size={17} />
                      </button>
                    ) : (
                      <span className="text-xs text-slate-600">Sin boleta</span>
                    )}
                  </td>
                )}
                {editable && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {onEdit && (
                        <button type="button" className="btn-icon" onClick={() => onEdit(e)} aria-label={`Editar gasto de ${e.supplier}`}>
                          <Pencil size={15} />
                        </button>
                      )}
                      {onDelete && (
                        <button type="button" className="btn-icon hover:text-red-600" onClick={() => onDelete(e)} aria-label={`Eliminar gasto de ${e.supplier}`}>
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="bg-slate-50 text-sm">
              <tr>
                <td colSpan={4} className="px-4 py-3 font-medium text-slate-600">
                  {rows.length} gasto{rows.length === 1 ? '' : 's'}
                  {category !== 'all' || query ? ' (filtrados)' : ''}
                </td>
                <td className="px-4 py-3 text-right font-bold whitespace-nowrap text-slate-900">{formatMoney(total, currency)}</td>
                {extraColumns > 0 && <td colSpan={extraColumns} />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick(): void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-6 rounded-full px-3 py-1 text-xs font-medium transition ${
        active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
      }`}
    >
      {children}
    </button>
  )
}
