import { Banknote, PiggyBank, Receipt, Scale } from 'lucide-react'
import { formatMoney } from '../lib/format'
import type { EventSummary } from '../lib/summary'
import type { Currency } from '../lib/types'

export function SummaryCards({ summary, currency, showQuoted }: { summary: EventSummary; currency: Currency; showQuoted?: boolean }) {
  const over = summary.remaining < 0
  const pct = Math.min(summary.pctUsed, 100)
  const barColor = over ? 'bg-red-500' : summary.pctUsed > 85 ? 'bg-amber-500' : 'bg-sol-gradient'

  return (
    <section className="space-y-4">
      <div className={`grid gap-4 sm:grid-cols-2 ${showQuoted ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        <Card icon={<Banknote size={18} />} label="Presupuesto total del sponsor" value={formatMoney(summary.budget, currency)} tone="slate" />
        <Card
          icon={<Receipt size={18} />}
          label="Total gastado"
          value={formatMoney(summary.spent, currency)}
          hint={`${summary.expenseCount} gasto${summary.expenseCount === 1 ? '' : 's'} registrado${summary.expenseCount === 1 ? '' : 's'}`}
          tone="purple"
        />
        <Card
          icon={<PiggyBank size={18} />}
          label="Saldo restante"
          value={formatMoney(summary.remaining, currency)}
          hint={over ? 'Presupuesto excedido' : 'Disponible'}
          tone={over ? 'red' : 'green'}
        />
        {showQuoted && (
          <Card
            icon={<Scale size={18} />}
            label="Cotizado (elegidas)"
            value={formatMoney(summary.quotedSelected, currency)}
            hint={
              summary.plannedTotal > 0
                ? `Planificado: ${formatMoney(summary.plannedTotal, currency)}`
                : summary.budget > 0
                  ? `${((summary.quotedSelected / summary.budget) * 100).toFixed(0)} % del presupuesto`
                  : undefined
            }
            tone="slate"
          />
        )}
      </div>
      <div className="card p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-slate-700">Ejecución del presupuesto</span>
          <span className={`font-semibold ${over ? 'text-red-600' : 'text-slate-900'}`}>{summary.pctUsed.toFixed(1)} %</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
          <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    </section>
  )
}

const tones = {
  slate: 'bg-slate-100 text-slate-700',
  purple: 'bg-violet-100 text-violet-700',
  green: 'bg-emerald-100 text-emerald-700',
  red: 'bg-red-100 text-red-700',
}

function Card({ icon, label, value, hint, tone }: { icon: React.ReactNode; label: string; value: string; hint?: string; tone: keyof typeof tones }) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2">
        <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${tones[tone]}`}>{icon}</span>
        <span className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</span>
      </div>
      <p className={`mt-3 text-2xl font-bold tracking-tight ${tone === 'red' ? 'text-red-600' : 'text-slate-900'}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}
