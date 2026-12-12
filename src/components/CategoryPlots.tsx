import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCompact, formatMoney } from '../lib/format'
import type { CategorySummary } from '../lib/summary'
import type { Currency } from '../lib/types'

type PlotProps = { categories: CategorySummary[]; currency: Currency }

export function DonutPlot({ categories, currency }: PlotProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={categories} dataKey="spent" nameKey="label" innerRadius="55%" outerRadius="85%" paddingAngle={2} stroke="none" isAnimationActive={false}>
          {categories.map((category) => (
            <Cell key={category.category} fill={category.color} />
          ))}
        </Pie>
        <Tooltip formatter={(value) => formatMoney(Number(value), currency)} />
      </PieChart>
    </ResponsiveContainer>
  )
}

export function BarPlot({ categories, currency, hasQuotes }: PlotProps & { hasQuotes: boolean }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={categories} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} interval={0} angle={-20} textAnchor="end" height={44} />
        <YAxis tickFormatter={(value) => formatCompact(Number(value))} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} width={48} />
        <Tooltip formatter={(value) => formatMoney(Number(value), currency)} cursor={{ fill: '#f1f5f9' }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {hasQuotes && <Bar dataKey="quoted" name="Cotizado (elegido)" fill="#cbd5e1" radius={[6, 6, 0, 0]} isAnimationActive={false} />}
        <Bar dataKey="spent" name="Gastado" fill="#9945ff" radius={[6, 6, 0, 0]} isAnimationActive={false}>
          {categories.map((category) => (
            <Cell key={category.category} fill={category.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
