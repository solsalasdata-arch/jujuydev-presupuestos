import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCompact, formatMoney } from '../lib/format'
import type { EventSummary } from '../lib/summary'
import type { Currency } from '../lib/types'

export function CategoryCharts({ summary, currency }: { summary: EventSummary; currency: Currency }) {
  const pieData = summary.byCategory.filter((c) => c.spent > 0)
  const hasQuotes = summary.byCategory.some((c) => c.quoted > 0)
  const hasPlan = summary.plannedTotal > 0
  const money = (v: unknown) => formatMoney(Number(v), currency)

  return (
    <section className="grid gap-4 lg:grid-cols-5">
      <div className="card p-5 lg:col-span-2">
        <h3 className="text-sm font-semibold text-slate-900">Gastos por categoría</h3>
        {pieData.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">Todavía no hay gastos cargados.</p>
        ) : (
          <>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="spent" nameKey="label" innerRadius="55%" outerRadius="85%" paddingAngle={2} stroke="none" animationDuration={500}>
                    {pieData.map((c) => (
                      <Cell key={c.category} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={money} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-2 space-y-1.5 text-sm">
              {pieData.map((c) => (
                <li key={c.category} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                    {c.label}
                  </span>
                  <span className="font-medium text-slate-900">
                    {formatMoney(c.spent, currency)}{' '}
                    <span className="text-xs font-normal text-slate-500">({((c.spent / summary.spent) * 100).toFixed(0)} %)</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="card p-5 lg:col-span-3">
        <h3 className="text-sm font-semibold text-slate-900">{hasPlan ? 'Planificado vs. cotizado vs. gastado' : hasQuotes ? 'Cotizado vs. gastado real' : 'Gasto por categoría'}</h3>
        <div className="mt-2 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={summary.byCategory} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} interval={0} angle={-20} textAnchor="end" height={44} />
              <YAxis tickFormatter={(v) => formatCompact(Number(v))} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} width={48} />
              <Tooltip formatter={money} cursor={{ fill: '#f1f5f9' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {hasPlan && <Bar dataKey="planned" name="Planificado" fill="#e2e8f0" stroke="#94a3b8" strokeDasharray="4 3" radius={[6, 6, 0, 0]} animationDuration={500} />}
              {hasQuotes && <Bar dataKey="quoted" name="Cotizado (elegido)" fill="#cbd5e1" radius={[6, 6, 0, 0]} animationDuration={500} />}
              <Bar dataKey="spent" name="Gastado" fill="#9945ff" radius={[6, 6, 0, 0]} animationDuration={500}>
                {summary.byCategory.map((c) => (
                  <Cell key={c.category} fill={c.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  )
}
