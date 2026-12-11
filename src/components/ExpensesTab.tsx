import { Plus } from 'lucide-react'
import { useState } from 'react'
import { api, errorMessage } from '../lib/api'
import type { Currency, Expense, Quote } from '../lib/types'
import { ExpenseForm, type ExpenseDraft } from './ExpenseForm'
import { ExpensesTable } from './ExpensesTable'
import { Modal } from './Modal'
import { ReceiptModal } from './ReceiptModal'
import { ErrorBox } from './States'

interface Props {
  eventId: string
  currency: Currency
  expenses: Expense[]
  quotes: Quote[]
  draft: ExpenseDraft | null
  onDraftConsumed(): void
  onChanged(): Promise<void>
}

export function ExpensesTab({ eventId, currency, expenses, quotes, draft, onDraftConsumed, onChanged }: Props) {
  const [editing, setEditing] = useState<Expense | 'new' | null>(draft ? 'new' : null)
  const [viewing, setViewing] = useState<Expense | null>(null)
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setEditing(null)
    onDraftConsumed()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">Registrá cada gasto real con su boleta. Solo los organizadores pueden ver los comprobantes.</p>
        <button type="button" className="btn-primary shrink-0" onClick={() => setEditing('new')}>
          <Plus size={16} /> Cargar gasto
        </button>
      </div>
      {error && <ErrorBox message={error} />}
      <ExpensesTable<Expense>
        expenses={expenses}
        currency={currency}
        onViewReceipt={setViewing}
        onEdit={setEditing}
        onDelete={async (x) => {
          if (!confirm(`¿Eliminar el gasto de ${x.supplier}? También se borra su boleta.`)) return
          try {
            setError(null)
            await api.deleteExpense(x.id)
            await onChanged()
          } catch (err) {
            setError(errorMessage(err))
          }
        }}
      />
      <Modal open={editing !== null} onClose={close} title={editing === 'new' ? 'Cargar gasto' : 'Editar gasto'} size="lg">
        {editing !== null && (
          <ExpenseForm
            eventId={eventId}
            currency={currency}
            quotes={quotes}
            initial={editing === 'new' ? null : editing}
            draft={editing === 'new' ? draft : null}
            onCancel={close}
            onSubmit={async (input, receipt) => {
              if (editing === 'new') await api.createExpense(input, receipt)
              else await api.updateExpense(editing.id, input, receipt)
              await onChanged()
              close()
            }}
          />
        )}
      </Modal>
      <ReceiptModal key={viewing?.id} expense={viewing} currency={currency} onClose={() => setViewing(null)} />
    </div>
  )
}
