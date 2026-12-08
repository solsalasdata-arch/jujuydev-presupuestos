import { CATEGORIES } from './categories'
import type { Category, EventItem, Expense, Quote } from './types'

export interface CategorySummary {
  category: Category
  label: string
  color: string
  spent: number
  quoted: number
  planned: number
  count: number
}

export interface EventSummary {
  budget: number
  spent: number
  remaining: number
  pctUsed: number
  quotedSelected: number
  plannedTotal: number
  expenseCount: number
  byCategory: CategorySummary[]
}

export function computeSummary(event: EventItem, expenses: Expense[], quotes: Quote[] = []): EventSummary {
  const byCategory = CATEGORIES.map<CategorySummary>((c) => ({
    category: c.id,
    label: c.label,
    color: c.color,
    spent: 0,
    quoted: 0,
    planned: event.category_budgets?.[c.id] ?? 0,
    count: 0,
  }))
  const idx = Object.fromEntries(byCategory.map((c) => [c.category, c])) as Record<Category, CategorySummary>

  let spent = 0
  for (const e of expenses) {
    spent += e.amount
    const row = idx[e.category] ?? idx.otros
    row.spent += e.amount
    row.count += 1
  }
  let quotedSelected = 0
  for (const q of quotes) {
    if (!q.is_selected || q.amount == null) continue
    quotedSelected += q.amount
    ;(idx[q.category] ?? idx.otros).quoted += q.amount
  }

  const budget = event.sponsor_budget
  return {
    budget,
    spent: round2(spent),
    remaining: round2(budget - spent),
    pctUsed: budget > 0 ? (spent / budget) * 100 : 0,
    quotedSelected: round2(quotedSelected),
    plannedTotal: round2(byCategory.reduce((s, c) => s + c.planned, 0)),
    expenseCount: expenses.length,
    byCategory: byCategory.map((c) => ({ ...c, spent: round2(c.spent), quoted: round2(c.quoted) })),
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100
