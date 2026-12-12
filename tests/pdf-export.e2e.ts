import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { EventItem, Expense, Quote } from '../src/lib/types'

const event: EventItem = {
  id: 'pdf-quality',
  name: 'Encuentro de comunidades tecnologicas de Jujuy y la Quebrada para fortalecer los proyectos de toda la provincia',
  description: null,
  location: 'San Salvador de Jujuy, Argentina',
  start_date: '2026-12-12',
  end_date: '2026-12-13',
  sponsor_name: 'Red de Cooperación para el Desarrollo de Comunidades Tecnológicas del Norte Argentino',
  sponsor_budget: 500000,
  currency: 'ARS',
  is_public: true,
  created_at: '2026-12-01T12:00:00Z',
}

const expenses: Expense[] = Array.from({ length: 32 }, (_, index) => ({
  id: `expense-${index}`,
  event_id: event.id,
  supplier: `Proveedor de gastos ${index + 1}`,
  expense_date: '2026-12-12',
  category: 'logistica',
  description: 'Alquiler de equipos de sonido, instalación de conectividad y apoyo técnico para los talleres de la jornada.',
  amount: 12500,
  quote_id: null,
  receipt_path: 'archivo-interno-no-exportar.pdf',
  created_at: event.created_at,
}))

const quotes: Quote[] = Array.from({ length: 24 }, (_, index) => ({
  id: `quote-${index}`,
  event_id: event.id,
  supplier: `Proveedor de cotizaciones ${index + 1}`,
  item: 'Servicio de logística, armado de sala y asistencia a participantes durante los talleres.',
  amount: 13000 + index,
  category: 'logistica',
  quoted_at: '2026-12-01',
  is_selected: index === 0,
  notes: 'nota-interna-no-exportar',
  created_at: event.created_at,
}))

test('downloads a legible multi-page PDF with document metadata and repeated table headings', async ({ page }, testInfo) => {
  await page.addInitScript((db) => {
    localStorage.setItem('jujuydev-presupuestos:v1', JSON.stringify(db))
  }, { events: [event], expenses, quotes })
  await page.goto('/evento/pdf-quality')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(event.name)

  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'PDF', exact: true }).click()
  const download = await pending
  expect(download.suggestedFilename()).toMatch(/-presupuesto\.pdf$/)
  const path = testInfo.outputPath('rendicion-multipagina.pdf')
  await download.saveAs(path)

  const pdf = await readFile(path, 'latin1')
  expect(pdf).toContain(`/Title (${event.name})`)
  expect(pdf).toMatch(/\/Lang\s*\(es-AR\)/)
  expect(pdf).not.toMatch(/archivo-interno-no-exportar|nota-interna-no-exportar/)
  const pages = Array.from(pdf.matchAll(/(?:^|\n)stream\r?\n([\s\S]*?)\r?\nendstream/g), ([, content]) => content)
    .filter((content) => content.includes('BT\n'))
  const expensePages = pages.filter((content) => content.includes('Alquiler de equipos de sonido'))
  const quotePages = pages.filter((content) => content.includes('Servicio de log\xedstica'))
  expect(expensePages.length).toBeGreaterThan(1)
  expect(quotePages.length).toBeGreaterThan(1)
  for (const content of expensePages) {
    expect(content).toContain('(Detalle de gastos)')
    expect(content).toContain('(Monto)')
  }
  for (const content of quotePages) {
    expect(content).toContain('(Cotizaciones consultadas)')
    expect(content).toContain('(Elegida)')
  }
  expect(expensePages.at(-1)).toContain('(Total de gastos)')
  expect(expensePages.at(-1)).toContain('400.000,00) Tj')
  expect(pages[0]).toContain('proyectos de toda la provincia)')
  expect(pages[0]).toContain('Comunidades Tecnol\xf3gicas del Norte Argentino)')
  for (const [index, content] of pages.entries()) {
    expect(content).toContain(`(P\xe1gina ${index + 1} de ${pages.length})`)
  }
  expect(pdf).toContain('/Subtype /Link')
  expect(pdf).toContain('/evento/pdf-quality)')
})

test('marks an empty private PDF without adding a public link', async ({ page }) => {
  await page.addInitScript((privateEvent) => {
    localStorage.setItem('jujuydev-presupuestos:v1', JSON.stringify({
      events: [privateEvent], expenses: [], quotes: [],
    }))
    sessionStorage.setItem('jujuydev-presupuestos:organizer', '1')
  }, { ...event, is_public: false })
  await page.goto('/evento/pdf-quality')
  await expect(page.getByText('Vista previa privada', { exact: true })).toBeVisible()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'PDF', exact: true }).click()
  const pdf = await readFile(await (await pending).path(), 'latin1')
  expect(pdf).toContain('(Sin gastos registrados)')
  expect(pdf).toContain('(Total de gastos)')
  expect(pdf).toContain('(Rendici\xf3n de un evento privado)')
  expect(pdf).not.toContain('/Subtype /Link')
})
