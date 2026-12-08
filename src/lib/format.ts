import type { Currency } from './types'

const plain = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatMoney(value: number, currency: Currency): string {
  if (currency === 'USDC' || currency === 'SOL') return `${plain.format(value)} ${currency}`
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency, minimumFractionDigits: 2 }).format(value)
}

export function formatCompact(value: number): string {
  return new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function formatDateRange(start: string | null, end: string | null): string {
  if (!start && !end) return 'Fecha a confirmar'
  if (!end || start === end) return formatDate(start ?? end)
  return `${formatDate(start)} – ${formatDate(end)}`
}

export function todayISO(): string {
  const d = new Date()
  const tz = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - tz).toISOString().slice(0, 10)
}

export function percent(part: number, total: number): number {
  if (total <= 0) return 0
  return (part / total) * 100
}

/** Link de WhatsApp si el contacto parece un teléfono argentino (ej. "388 471 3640"). */
export function whatsappLink(contact: string | null | undefined): string | null {
  if (!contact || /@|https?:/i.test(contact)) return null
  let digits = contact.replace(/\D/g, '')
  if (digits.length < 10 || digits.length > 13) return null
  if (digits.startsWith('0')) digits = digits.slice(1)
  if (!digits.startsWith('54')) digits = `549${digits}`
  return `https://wa.me/${digits}`
}
