import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { EventInput, ExpenseInput, QuoteInput } from './types'

const privateEvent: EventInput = {
  name: 'Encuentro de prueba',
  description: null,
  location: null,
  start_date: null,
  end_date: null,
  sponsor_name: null,
  sponsor_budget: 100,
  currency: 'ARS',
  is_public: false,
}

const quoteInput = (eventId: string, overrides: Partial<QuoteInput> = {}): QuoteInput => ({
  event_id: eventId,
  category: 'almuerzo',
  supplier: 'Proveedor de prueba',
  item: 'Menú',
  amount: 25,
  quoted_at: '2026-12-01',
  notes: null,
  ...overrides,
})

const expenseInput = (eventId: string, overrides: Partial<ExpenseInput> = {}): ExpenseInput => ({
  event_id: eventId,
  category: 'almuerzo',
  supplier: 'Proveedor de prueba',
  description: null,
  amount: 20,
  expense_date: '2026-12-12',
  quote_id: null,
  ...overrides,
})

function storage() {
  const entries = new Map<string, string>()
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', storage())
  vi.stubGlobal('sessionStorage', storage())
  vi.stubEnv('VITE_DEMO_ORGANIZER_KEY', 'jujuydev')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('omite los datos internos en el contrato demo y restringe las boletas al organizador', async () => {
  const { localApi } = await import('./localApi')
  const [event] = await localApi.public.listEvents()
  const [quote] = await localApi.public.listQuotes(event.id)
  const [expense] = await localApi.public.listExpenses(event.id)
  expect(Object.keys(event)).not.toContain('created_at')
  expect(Object.keys(quote)).not.toContain('notes')
  expect(Object.keys(expense)).not.toContain('receipt_path')
  await expect(localApi.listExpenses(event.id)).rejects.toThrow('Necesitás ingresar como organizador')

  await localApi.signIn('', 'jujuydev')
  const [internalExpense] = await localApi.listExpenses(event.id)
  expect(internalExpense.receipt_path).toBeTruthy()
  const path = internalExpense.receipt_path!
  await expect(localApi.downloadReceipt(path)).resolves.toBeInstanceOf(Blob)
  await expect(localApi.updateEvent(event.id, { currency: 'USD' })).rejects.toThrow('No se puede cambiar la moneda')

  await localApi.updateEvent(event.id, { is_public: false })
  expect(await localApi.public.getEvent(event.id)).toMatchObject({ is_public: false })
  await localApi.signOut()
  await expect(localApi.public.getEvent(event.id)).resolves.toBeNull()
  await expect(localApi.public.listQuotes(event.id)).resolves.toEqual([])
  await expect(localApi.public.listExpenses(event.id)).resolves.toEqual([])
  await expect(localApi.downloadReceipt(path)).rejects.toThrow('Necesitás ingresar como organizador')
})

it('rechaza crear o actualizar gastos con cotizaciones de otro evento o categoría', async () => {
  const { localApi } = await import('./localApi')
  await localApi.signIn('', 'jujuydev')
  const event = await localApi.createEvent(privateEvent)
  const otherEvent = await localApi.createEvent({ ...privateEvent, name: 'Otro evento' })
  const validQuote = await localApi.createQuote(quoteInput(event.id))
  const foreignQuote = await localApi.createQuote(quoteInput(otherEvent.id))
  const otherCategory = await localApi.createQuote(quoteInput(event.id, { category: 'logistica' }))
  const error = 'La cotización debe corresponder al evento y a la categoría del gasto.'

  for (const quote of [foreignQuote, otherCategory]) {
    await expect(localApi.createExpense(expenseInput(event.id, { quote_id: quote.id }))).rejects.toThrow(error)
  }
  await expect(localApi.listExpenses(event.id)).resolves.toEqual([])

  const expense = await localApi.createExpense(expenseInput(event.id, { quote_id: validQuote.id }))
  await expect(localApi.updateExpense(expense.id, { quote_id: foreignQuote.id })).rejects.toThrow(error)
  await expect(localApi.updateExpense(expense.id, { category: 'logistica' })).rejects.toThrow(error)
  await expect(localApi.listExpenses(event.id)).resolves.toEqual([expense])

  await expect(localApi.updateExpense(expense.id, {
    quote_id: otherCategory.id,
    category: 'logistica',
  })).resolves.toMatchObject({ quote_id: otherCategory.id, category: 'logistica' })
})

it('protege el evento y la categoría de una cotización vinculada y limpia el vínculo al borrarla', async () => {
  const { localApi } = await import('./localApi')
  await localApi.signIn('', 'jujuydev')
  const event = await localApi.createEvent(privateEvent)
  const otherEvent = await localApi.createEvent({ ...privateEvent, name: 'Otro evento' })
  const quote = await localApi.createQuote(quoteInput(event.id))
  const expense = await localApi.createExpense(expenseInput(event.id, { quote_id: quote.id }))

  const error = 'No se puede cambiar el evento o categoría de una cotización vinculada a un gasto.'
  await expect(localApi.updateQuote(quote.id, { category: 'logistica' })).rejects.toThrow(error)
  await expect(localApi.updateQuote(quote.id, { event_id: otherEvent.id })).rejects.toThrow(error)
  await expect(localApi.listQuotes(event.id)).resolves.toEqual([quote])
  await expect(localApi.listQuotes(otherEvent.id)).resolves.toEqual([])
  await expect(localApi.updateQuote(quote.id, { amount: 30 })).resolves.toMatchObject({ amount: 30 })

  await localApi.deleteQuote(quote.id)
  await expect(localApi.listQuotes(event.id)).resolves.toEqual([])
  await expect(localApi.listExpenses(event.id)).resolves.toEqual([{ ...expense, quote_id: null }])
})

it('limita la selección de cotizaciones por evento y categoría', async () => {
  const { localApi } = await import('./localApi')
  await localApi.signIn('', 'jujuydev')
  const event = await localApi.createEvent(privateEvent)
  const otherEvent = await localApi.createEvent({ ...privateEvent, name: 'Otro evento' })
  const first = await localApi.createQuote(quoteInput(event.id))
  const second = await localApi.createQuote(quoteInput(event.id, { amount: 30 }))
  const otherCategory = await localApi.createQuote(quoteInput(event.id, { category: 'logistica' }))
  const foreignQuote = await localApi.createQuote(quoteInput(otherEvent.id))
  const selectedIds = async (id: string) => {
    const quotes = await localApi.listQuotes(id)
    return quotes.filter((quote) => quote.is_selected).map((quote) => quote.id).sort()
  }

  await expect(selectedIds(event.id)).resolves.toEqual([])
  for (const quote of [first, otherCategory, foreignQuote, second]) {
    await localApi.toggleQuoteSelection(quote.id)
  }
  await expect(selectedIds(event.id)).resolves.toEqual([second.id, otherCategory.id].sort())
  await expect(selectedIds(otherEvent.id)).resolves.toEqual([foreignQuote.id])

  await localApi.toggleQuoteSelection(second.id)
  await expect(selectedIds(event.id)).resolves.toEqual([otherCategory.id])
  await expect(localApi.updateQuote(otherCategory.id, { category: 'almuerzo' }))
    .resolves.toMatchObject({ category: 'almuerzo', is_selected: false })
})

it('conserva una boleta al editar sin reemplazo y sólo la quita al pedirlo', async () => {
  const { localApi } = await import('./localApi')
  await localApi.signIn('', 'jujuydev')
  const [event] = await localApi.listEvents()
  const expenses = await localApi.listExpenses(event.id)
  const expense = expenses.find((row) => row.receipt_path)
  if (!expense) throw new Error('Falta un gasto de ejemplo con boleta')

  await expect(localApi.updateExpense(expense.id, { description: 'Detalle editado' }))
    .resolves.toMatchObject({ description: 'Detalle editado', receipt_path: expense.receipt_path })

  const invalidFile = new File(['nota'], 'nota.txt', { type: 'text/plain' })
  await expect(localApi.updateExpense(expense.id, { amount: 10 }, { file: invalidFile }))
    .rejects.toThrow('Elegí un comprobante')
  const updated = { ...expense, description: 'Detalle editado' }
  expect((await localApi.listExpenses(event.id)).find((row) => row.id === expense.id)).toEqual(updated)

  await expect(localApi.updateExpense(expense.id, {}, { remove: true }))
    .resolves.toEqual({ ...updated, receipt_path: null })
  expect((await localApi.listExpenses(event.id)).find((row) => row.id === expense.id)?.receipt_path).toBeNull()
})

it('borra los gastos y cotizaciones de un evento sin tocar los de otros eventos', async () => {
  const { localApi } = await import('./localApi')
  await localApi.signIn('', 'jujuydev')
  const event = await localApi.createEvent(privateEvent)
  const otherEvent = await localApi.createEvent({ ...privateEvent, name: 'Otro evento' })
  const quote = await localApi.createQuote(quoteInput(event.id))
  const otherQuote = await localApi.createQuote(quoteInput(otherEvent.id))
  await localApi.createExpense(expenseInput(event.id, { quote_id: quote.id }))
  const otherExpense = await localApi.createExpense(expenseInput(otherEvent.id, { quote_id: otherQuote.id }))

  await localApi.deleteEvent(event.id)
  await expect(localApi.getEvent(event.id)).resolves.toBeNull()
  await expect(localApi.listQuotes(event.id)).resolves.toEqual([])
  await expect(localApi.listExpenses(event.id)).resolves.toEqual([])
  await expect(localApi.listQuotes(otherEvent.id)).resolves.toEqual([otherQuote])
  await expect(localApi.listExpenses(otherEvent.id)).resolves.toEqual([otherExpense])
})
