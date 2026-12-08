import { formatDateRange } from './format'
import type { EventItem, Quote } from './types'

/** Mensaje para pedirle presupuesto a un proveedor (WhatsApp, DM o email). */
export function quoteRequestMessage(event: EventItem, quote: Pick<Quote, 'supplier' | 'item' | 'notes'>): string {
  const when = event.start_date ? formatDateRange(event.start_date, event.end_date) : null
  const lines = [
    `¡Hola, ${quote.supplier}! ¿Cómo están?`,
    `Estamos organizando "${event.name}"${when ? ` (${when})` : ''}${event.location ? ` en ${event.location}` : ''}.`,
    `Queríamos pedirles presupuesto por: ${quote.item}.`,
  ]
  if (quote.notes) lines.push(`Detalles: ${quote.notes}.`)
  lines.push('¿Nos podrían pasar el precio, la disponibilidad para esa fecha y la forma de pago? ¡Muchas gracias!')
  return lines.join('\n\n')
}

export function whatsappWithText(link: string, text: string): string {
  return `${link}?text=${encodeURIComponent(text)}`
}
