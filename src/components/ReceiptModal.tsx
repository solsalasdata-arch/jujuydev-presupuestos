import { ExternalLink, FileText } from 'lucide-react'
import { useReceiptFile } from '../hooks/useReceiptFile'
import { formatDate, formatMoney } from '../lib/format'
import type { Currency, Expense } from '../lib/types'
import { CategoryBadge } from './CategoryBadge'
import { Modal } from './Modal'

export function ReceiptModal({ expense, currency, onClose }: { expense: Expense | null; currency: Currency; onClose(): void }) {
  const receipt = useReceiptFile(expense?.receipt_path ?? null)
  const url = receipt?.url
  return (
    <Modal open={Boolean(expense)} onClose={onClose} title="Boleta del gasto" size="lg">
      {expense && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-4">
            <Item label="Fecha">{formatDate(expense.expense_date)}</Item>
            <Item label="Proveedor">{expense.supplier}</Item>
            <Item label="Categoría">
              <CategoryBadge category={expense.category} />
            </Item>
            <Item label="Monto">
              <span className="font-semibold">{formatMoney(expense.amount, currency)}</span>
            </Item>
            {expense.description && (
              <div className="col-span-2 sm:col-span-4">
                <Item label="Descripción">{expense.description}</Item>
              </div>
            )}
          </dl>
          {!url ? (
            <p className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
              {expense.receipt_path ? (receipt ? 'No se pudo cargar la boleta.' : 'Cargando boleta…') : 'Este gasto no tiene boleta adjunta.'}
            </p>
          ) : receipt.pdf ? (
            <a href={url} target="_blank" rel="noreferrer" className="btn-secondary w-full">
              <FileText size={16} /> Abrir comprobante PDF
            </a>
          ) : (
            <div className="space-y-2">
              <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <img src={url} alt={`Boleta de ${expense.supplier}`} className="mx-auto max-h-[60vh] w-auto object-contain" />
              </a>
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-violet-700 hover:underline">
                <ExternalLink size={12} /> Abrir en tamaño completo
              </a>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-slate-900">{children}</dd>
    </div>
  )
}
