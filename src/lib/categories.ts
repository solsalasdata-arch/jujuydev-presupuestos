import type { Category } from './types'

export const CATEGORIES: { id: Category; label: string; color: string }[] = [
  { id: 'coffee_break', label: 'Coffee Break', color: '#9945ff' },
  { id: 'almuerzo', label: 'Almuerzo', color: '#14b8a6' },
  { id: 'logistica', label: 'Logística', color: '#f59e0b' },
  { id: 'premios', label: 'Premios', color: '#ec4899' },
  { id: 'merch', label: 'Merch y diseño', color: '#3b82f6' },
  { id: 'otros', label: 'Otros', color: '#64748b' },
]

const byId = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<Category, (typeof CATEGORIES)[number]>

export const categoryLabel = (c: Category) => byId[c]?.label ?? c
export const categoryColor = (c: Category) => byId[c]?.color ?? '#64748b'

/** Cotizaciones con precio (excluye las pedidas que todavía no respondieron). */
export const pricedAmounts = (qs: { amount: number | null }[]) => qs.flatMap((q) => (q.amount == null ? [] : [q.amount]))
