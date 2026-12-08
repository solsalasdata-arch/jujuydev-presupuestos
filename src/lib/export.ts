import { api } from './api'
import { categoryLabel } from './categories'
import { formatDate, formatDateRange, formatMoney } from './format'
import type { EventSummary } from './summary'
import type { EventItem, Expense, Quote } from './types'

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

const publicReceipt = (x: Expense) => (x.receipt_path && !x.receipt_path.startsWith('data:') ? api.receiptUrl(x.receipt_path) : '')

export function exportCsv(event: EventItem, summary: EventSummary, expenses: Expense[], quotes: Quote[]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v)
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const num = (n: number) => n.toFixed(2).replace('.', ',')
  const lines: (string | number | null)[][] = [
    ['Evento', event.name],
    ['Fechas', formatDateRange(event.start_date, event.end_date)],
    ['Sponsor', event.sponsor_name ?? ''],
    ['Moneda', event.currency],
    ['Presupuesto total', num(summary.budget)],
    ['Total gastado', num(summary.spent)],
    ['Saldo restante', num(summary.remaining)],
    [],
    ['RESUMEN POR CATEGORÍA'],
    ['Categoría', 'Planificado', 'Cotizado (elegido)', 'Gastado', 'Cantidad de gastos'],
    ...summary.byCategory.map((c) => [c.label, num(c.planned), num(c.quoted), num(c.spent), c.count]),
    [],
    ['GASTOS'],
    ['Fecha', 'Proveedor', 'Categoría', 'Descripción', 'Monto', 'Boleta'],
    ...expenses.map((x) => [
      formatDate(x.expense_date),
      x.supplier,
      categoryLabel(x.category),
      x.description ?? '',
      num(x.amount),
      publicReceipt(x) || (x.receipt_path ? 'Sí' : 'No'),
    ]),
    [],
    ['COTIZACIONES'],
    ['Fecha', 'Categoría', 'Proveedor', 'Ítem', 'Monto', 'Elegida', 'Notas'],
    ...quotes.map((q) => [
      formatDate(q.quoted_at),
      categoryLabel(q.category),
      q.supplier,
      q.item,
      q.amount == null ? 'Pendiente' : num(q.amount),
      q.is_selected ? 'Sí' : 'No',
      q.notes ?? '',
    ]),
  ]
  // Separador ";" y BOM para que Excel en español lo abra correctamente.
  const csv = '\ufeff' + lines.map((l) => l.map(esc).join(';')).join('\r\n')
  download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${slug(event.name)}-presupuesto.csv`)
}

export async function exportPdf(event: EventItem, summary: EventSummary, expenses: Expense[], quotes: Quote[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const money = (n: number) => formatMoney(n, event.currency)
  const pageW = doc.internal.pageSize.getWidth()
  const lastY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY

  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, pageW, 92, 'F')
  doc.setFillColor(153, 69, 255)
  doc.rect(0, 92, pageW / 2, 4, 'F')
  doc.setFillColor(20, 241, 149)
  doc.rect(pageW / 2, 92, pageW / 2, 4, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text(event.name, 40, 42)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const meta = [formatDateRange(event.start_date, event.end_date), event.location, event.sponsor_name && `Sponsor: ${event.sponsor_name}`]
    .filter(Boolean)
    .join('  ·  ')
  doc.text(meta, 40, 62)
  doc.text(`Kount · Reporte de transparencia · generado el ${new Date().toLocaleString('es-AR')}`, 40, 78)

  doc.setTextColor(15, 23, 42)
  autoTable(doc, {
    startY: 116,
    theme: 'grid',
    head: [['Presupuesto del sponsor', 'Total gastado', 'Saldo restante', '% ejecutado']],
    body: [[money(summary.budget), money(summary.spent), money(summary.remaining), `${summary.pctUsed.toFixed(1)} %`]],
    headStyles: { fillColor: [241, 245, 249], textColor: [71, 85, 105], fontStyle: 'bold' },
    bodyStyles: { fontSize: 12, fontStyle: 'bold', textColor: summary.remaining < 0 ? [185, 28, 28] : [15, 23, 42] },
  })

  autoTable(doc, {
    startY: lastY() + 20,
    head: [['Categoría', 'Planificado', 'Cotizado (elegido)', 'Gastado', '% del gasto', 'Gastos']],
    body: summary.byCategory.map((c) => [
      c.label,
      money(c.planned),
      money(c.quoted),
      money(c.spent),
      summary.spent > 0 ? `${((c.spent / summary.spent) * 100).toFixed(1)} %` : '—',
      String(c.count),
    ]),
    foot: [['Total', money(summary.plannedTotal), money(summary.quotedSelected), money(summary.spent), summary.spent > 0 ? '100 %' : '—', String(summary.expenseCount)]],
    headStyles: { fillColor: [15, 23, 42] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    didParseCell: (data) => {
      if (data.section !== 'body' && data.column.index > 0) data.cell.styles.halign = 'right'
    },
  })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('Detalle de gastos', 40, lastY() + 30)
  const receiptLinks = expenses.map(publicReceipt)
  autoTable(doc, {
    startY: lastY() + 40,
    head: [['Fecha', 'Proveedor', 'Categoría', 'Descripción', 'Monto', 'Boleta']],
    body: expenses.map((x, i) => [
      formatDate(x.expense_date),
      x.supplier,
      categoryLabel(x.category),
      x.description ?? '',
      money(x.amount),
      receiptLinks[i] ? 'Ver foto' : x.receipt_path ? 'Adjunta' : '—',
    ]),
    headStyles: { fillColor: [153, 69, 255] },
    columnStyles: { 4: { halign: 'right' }, 5: { textColor: [124, 58, 237] } },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 5 && receiptLinks[data.row.index]) {
        doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, { url: receiptLinks[data.row.index] })
      }
    },
  })

  if (quotes.length) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.text('Cotizaciones consultadas', 40, lastY() + 30)
    autoTable(doc, {
      startY: lastY() + 40,
      head: [['Fecha', 'Categoría', 'Proveedor', 'Ítem', 'Monto', 'Elegida']],
      body: quotes.map((q) => [
        formatDate(q.quoted_at),
        categoryLabel(q.category),
        q.supplier,
        q.item,
        q.amount == null ? 'Pendiente' : money(q.amount),
        q.is_selected ? 'Sí' : '',
      ]),
      headStyles: { fillColor: [20, 184, 166] },
      columnStyles: { 4: { halign: 'right' }, 5: { halign: 'center', fontStyle: 'bold' } },
    })
  }

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(`${window.location.origin}/evento/${event.id}`, 40, doc.internal.pageSize.getHeight() - 20)
    doc.text(`Página ${i} de ${pages}`, pageW - 40, doc.internal.pageSize.getHeight() - 20, { align: 'right' })
  }

  doc.save(`${slug(event.name)}-presupuesto.pdf`)
}
