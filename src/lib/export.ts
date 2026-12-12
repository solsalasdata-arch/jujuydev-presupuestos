import { categoryLabel } from './categories'
import { formatDate, formatDateRange, formatMoney } from './format'
import type { EventSummary } from './summary'
import type { PublicEvent, PublicExpense, PublicQuote } from './types'

function slug(s: string) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function buildCsv(event: PublicEvent, summary: EventSummary, expenses: PublicExpense[], quotes: PublicQuote[]) {
  type Cell = string | number | null | { amount: number }
  const esc = (v: Cell) => {
    const s = typeof v === 'string' && /^(?:\s*[-=+@＝＋－＠]|[\t\r\n])/.test(v)
      ? `'${v}`
      : v == null ? '' : typeof v === 'object' ? v.amount.toFixed(2).replace('.', ',') : String(v)
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const num = (amount: number) => ({ amount })
  const lines: Cell[][] = [
    ['Evento', event.name],
    ['Fechas', formatDateRange(event.start_date, event.end_date)],
    ['Sponsor', event.sponsor_name ?? ''],
    ['Moneda', event.currency],
    ['Presupuesto total', num(summary.budget)],
    ['Total gastado', num(summary.spent)],
    ['Saldo restante', num(summary.remaining)],
    [],
    ['RESUMEN POR CATEGORÍA'],
    ['Categoría', 'Cotizado (elegido)', 'Gastado', 'Cantidad de gastos'],
    ...summary.byCategory.map((c) => [c.label, num(c.quoted), num(c.spent), c.count]),
    [],
    ['GASTOS'],
    ['Fecha', 'Proveedor', 'Categoría', 'Descripción', 'Monto'],
    ...expenses.map((x) => [
      formatDate(x.expense_date),
      x.supplier,
      categoryLabel(x.category),
      x.description ?? '',
      num(x.amount),
    ]),
    [],
    ['COTIZACIONES'],
    ['Fecha', 'Categoría', 'Proveedor', 'Ítem', 'Monto', 'Elegida'],
    ...quotes.map((q) => [
      formatDate(q.quoted_at),
      categoryLabel(q.category),
      q.supplier,
      q.item,
      num(q.amount),
      q.is_selected ? 'Sí' : 'No',
    ]),
  ]
  // Separador ";" y BOM para que Excel en español lo abra correctamente.
  return '\ufeff' + lines.map((l) => l.map(esc).join(';')).join('\r\n')
}

export function exportCsv(event: PublicEvent, summary: EventSummary, expenses: PublicExpense[], quotes: PublicQuote[]) {
  const csv = buildCsv(event, summary, expenses, quotes)
  download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${slug(event.name)}-presupuesto.csv`)
}

export async function exportPdf(event: PublicEvent, summary: EventSummary, expenses: PublicExpense[], quotes: PublicQuote[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const money = (n: number) => formatMoney(n, event.currency)
  const pageW = doc.internal.pageSize.getWidth()
  const margin = 40
  const textW = pageW - 2 * margin
  const lastY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
  const sectionHeading = (content: string, colSpan: number) => [{
    content,
    colSpan,
    styles: {
      fontSize: 13,
      textColor: [15, 23, 42] as [number, number, number],
      fillColor: 255,
      cellPadding: { top: 8, right: 0, bottom: 6, left: 0 },
    },
  }]

  doc.setProperties({ title: event.name, subject: 'Rendición de gastos y cotizaciones', author: 'JujuyDev' })
  doc.setLanguage('es-AR')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  const title = doc.splitTextToSize(event.name, textW) as string[]
  const titleY = 38
  const metaY = titleY + title.length * doc.getLineHeight() + 5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const meta = [formatDateRange(event.start_date, event.end_date), event.location, event.sponsor_name && `Sponsor: ${event.sponsor_name}`]
    .filter(Boolean)
    .join('  ·  ')
  const details = doc.splitTextToSize(meta, textW) as string[]
  const generatedY = metaY + details.length * doc.getLineHeight() + 4
  const headerHeight = generatedY + 14
  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, pageW, headerHeight, 'F')
  doc.setFillColor(153, 69, 255)
  doc.rect(0, headerHeight, pageW / 2, 4, 'F')
  doc.setFillColor(20, 241, 149)
  doc.rect(pageW / 2, headerHeight, pageW / 2, 4, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text(title, margin, titleY)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(details, margin, metaY)
  doc.text(`JujuyDev · Moneda: ${event.currency} · Generado el ${new Date().toLocaleString('es-AR')}`, margin, generatedY)

  doc.setTextColor(15, 23, 42)
  autoTable(doc, {
    startY: headerHeight + 24,
    theme: 'grid',
    head: [['Presupuesto del sponsor', 'Total gastado', 'Saldo restante', '% ejecutado']],
    body: [[money(summary.budget), money(summary.spent), money(summary.remaining), `${summary.pctUsed.toFixed(1)} %`]],
    headStyles: { fillColor: [241, 245, 249], textColor: [71, 85, 105], fontStyle: 'bold' },
    bodyStyles: { fontSize: 12, fontStyle: 'bold', textColor: summary.remaining < 0 ? [185, 28, 28] : [15, 23, 42] },
  })

  autoTable(doc, {
    startY: lastY() + 20,
    head: [['Categoría', 'Cotizado (elegido)', 'Gastado', '% del gasto', 'Gastos']],
    body: summary.byCategory.map((c) => [
      c.label,
      money(c.quoted),
      money(c.spent),
      summary.spent > 0 ? `${((c.spent / summary.spent) * 100).toFixed(1)} %` : '—',
      String(c.count),
    ]),
    foot: [['Total', money(summary.quotedSelected), money(summary.spent), summary.spent > 0 ? '100 %' : '—', String(summary.expenseCount)]],
    headStyles: { fillColor: [15, 23, 42] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    didParseCell: (data) => {
      if (data.section !== 'body' && data.column.index > 0) data.cell.styles.halign = 'right'
    },
  })

  autoTable(doc, {
    startY: lastY() + 20,
    showHead: 'everyPage',
    showFoot: 'lastPage',
    rowPageBreak: 'avoid',
    head: [sectionHeading('Detalle de gastos', 5), ['Fecha', 'Proveedor', 'Categoría', 'Descripción', 'Monto']],
    body: expenses.length ? expenses.map((x) => [
      formatDate(x.expense_date),
      x.supplier,
      categoryLabel(x.category),
      x.description ?? '',
      money(x.amount),
    ]) : [[{ content: 'Sin gastos registrados', colSpan: 5 }]],
    foot: [[{ content: 'Total de gastos', colSpan: 4 }, money(summary.spent)]],
    headStyles: { fillColor: [109, 40, 217] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
    columnStyles: { 4: { halign: 'right' } },
    didParseCell: (data) => {
      if (data.column.index === 4) data.cell.styles.halign = 'right'
    },
  })

  if (quotes.length) {
    autoTable(doc, {
      startY: lastY() + 20,
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      head: [sectionHeading('Cotizaciones consultadas', 6), ['Fecha', 'Categoría', 'Proveedor', 'Ítem', 'Monto', 'Elegida']],
      body: quotes.map((q) => [
        formatDate(q.quoted_at),
        categoryLabel(q.category),
        q.supplier,
        q.item,
        money(q.amount),
        q.is_selected ? 'Sí' : 'No',
      ]),
      headStyles: { fillColor: [15, 118, 110] },
      columnStyles: { 4: { halign: 'right' }, 5: { halign: 'center', fontStyle: 'bold' } },
      didParseCell: (data) => {
        if (data.section !== 'head') return
        if (data.column.index === 4) data.cell.styles.halign = 'right'
        if (data.column.index === 5) data.cell.styles.halign = 'center'
      },
    })
  }

  const pages = doc.getNumberOfPages()
  const footerY = doc.internal.pageSize.getHeight() - 20
  const publicUrl = event.is_public
    ? new URL(`/evento/${encodeURIComponent(event.id)}`, window.location.origin).href
    : null
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    if (publicUrl) doc.textWithLink('Ver rendición pública', margin, footerY, { url: publicUrl })
    else doc.text('Rendición de un evento privado', margin, footerY)
    doc.text(`Página ${i} de ${pages}`, pageW - margin, footerY, { align: 'right' })
  }

  doc.save(`${slug(event.name)}-presupuesto.pdf`)
}
