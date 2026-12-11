import { expect, it } from 'vitest'
import { buildCsv } from './export'
import { computeSummary } from './summary'
import type { PublicEvent } from './types'

it('descarga los datos de rendición sin incluir campos internos aunque estén en la entrada', () => {
  const event = {
    id: 'event',
    name: 'Encuentro JujuyDev',
    description: null,
    location: null,
    start_date: '2026-12-12',
    end_date: '2026-12-12',
    sponsor_name: 'Sponsor',
    sponsor_budget: 100,
    currency: 'ARS',
    is_public: true,
    created_by: 'organizador-interno',
  } satisfies PublicEvent & { created_by: string }
  const expenses = [{
    id: 'expense', event_id: event.id, expense_date: '2026-12-12', supplier: 'Panadería', category: 'coffee_break' as const,
    description: 'Café; "tostado"', amount: 40.5, receipt_path: 'boletas/archivo-privado.pdf', quote_id: 'vinculo-interno',
  }]
  const quotes = [{
    id: 'quote', event_id: event.id, category: 'coffee_break' as const, supplier: 'Panadería', item: 'Café',
    quoted_at: '2026-12-01', amount: 50, is_selected: true, notes: 'nota-interna',
  }]

  const csv = buildCsv(event, computeSummary(event, expenses, quotes), expenses, quotes)

  expect(csv).toContain('Fecha;Proveedor;Categoría;Descripción;Monto\r\n')
  expect(csv).toContain('12/12/2026;Panadería;Coffee Break;"Café; ""tostado""";40,50')
  expect(csv).toContain('Fecha;Categoría;Proveedor;Ítem;Monto;Elegida\r\n')
  expect(csv).toContain('01/12/2026;Coffee Break;Panadería;Café;50,00;Sí')
  expect(csv).not.toMatch(/Boleta|Notas|nota-interna|archivo-privado|vinculo-interno|organizador-interno/)

  const textEvent = { ...event, name: '  +Nombre', sponsor_budget: 0 }
  const safeCsv = buildCsv(textEvent, computeSummary(textEvent, expenses, quotes), expenses, quotes)
  expect(safeCsv).toContain("Evento;'  +Nombre")
  expect(safeCsv).toContain('Saldo restante;-40,50')
})
