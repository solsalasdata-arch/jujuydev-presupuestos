import { expect, it } from 'vitest'
import { computeSummary } from './summary'
import type { PublicEvent, PublicExpense, PublicQuote } from './types'

const event: PublicEvent = {
  id: 'encuentro',
  name: 'Encuentro de prueba',
  description: null,
  location: null,
  start_date: null,
  end_date: null,
  sponsor_name: null,
  sponsor_budget: 100,
  currency: 'ARS',
  is_public: true,
}

const expense = (id: string, category: PublicExpense['category'], amount: number): PublicExpense => ({
  id,
  category,
  amount,
  event_id: event.id,
  expense_date: '2026-12-12',
  supplier: 'Proveedor',
  description: null,
})

const quote = (id: string, category: PublicQuote['category'], amount: number, selected: boolean): PublicQuote => ({
  id,
  category,
  amount,
  event_id: event.id,
  quoted_at: '2026-12-01',
  supplier: 'Proveedor',
  item: 'Servicio',
  is_selected: selected,
})

it('calcula totales generales y por categoría sin sumar cotizaciones no elegidas', () => {
  const expenses = [expense('a', 'almuerzo', 20.1), expense('b', 'almuerzo', 30.2), expense('c', 'logistica', 9.9)]
  const quotes = [quote('a', 'almuerzo', 60, true), quote('b', 'almuerzo', 500, false), quote('c', 'premios', 15, true)]

  const summary = computeSummary(event, expenses, quotes)

  expect(summary).toMatchObject({ budget: 100, spent: 60.2, remaining: 39.8, quotedSelected: 75, expenseCount: 3 })
  expect(summary.pctUsed).toBeCloseTo(60.2)
  expect(summary.byCategory.map(({ category, spent, quoted, count }) => ({ category, spent, quoted, count }))).toEqual([
    { category: 'coffee_break', spent: 0, quoted: 0, count: 0 },
    { category: 'almuerzo', spent: 50.3, quoted: 60, count: 2 },
    { category: 'logistica', spent: 9.9, quoted: 0, count: 1 },
    { category: 'premios', spent: 0, quoted: 15, count: 0 },
    { category: 'otros', spent: 0, quoted: 0, count: 0 },
  ])
})

it('devuelve totales en cero y conserva todas las categorías sin movimientos', () => {
  const summary = computeSummary(event, [])

  expect(summary).toMatchObject({ budget: 100, spent: 0, remaining: 100, pctUsed: 0, quotedSelected: 0, expenseCount: 0 })
  expect(summary.byCategory).toHaveLength(5)
  expect(summary.byCategory.every(({ spent, quoted, count }) => spent === 0 && quoted === 0 && count === 0)).toBe(true)
})

it('muestra el saldo negativo y no limita el porcentaje cuando se excede el presupuesto', () => {
  const summary = computeSummary(event, [expense('a', 'otros', 120.51)])

  expect(summary).toMatchObject({ spent: 120.51, remaining: -20.51 })
  expect(summary.pctUsed).toBeCloseTo(120.51)
})

it('no divide por cero aunque haya gastos sin presupuesto', () => {
  const summary = computeSummary({ ...event, sponsor_budget: 0 }, [expense('a', 'otros', 12.34)])

  expect(summary).toMatchObject({ budget: 0, spent: 12.34, remaining: -12.34, pctUsed: 0 })
})

it('agrupa en Otros las categorías desconocidas recibidas de datos externos', () => {
  const unrecognized = 'transporte' as PublicExpense['category']
  const summary = computeSummary(event, [expense('a', unrecognized, 7)], [quote('a', unrecognized, 10, true)])

  expect(summary.byCategory.find((row) => row.category === 'otros'))
    .toMatchObject({ spent: 7, quoted: 10, count: 1 })
})
