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

/** Link de WhatsApp si el contacto parece un celular argentino (ej. "388 471 3640", "0388 15 471 3640", "+54 9 388 471 3640"). */
export function whatsappLink(contact: string | null | undefined): string | null {
  if (!contact || /@|https?:|\.com/i.test(contact)) return null
  let d = contact.replace(/\D/g, '')
  if (d.startsWith('54')) d = d.slice(d.startsWith('549') ? 3 : 2)
  if (d.startsWith('0')) d = d.slice(1)
  // Formato nacional con "15" entre el código de área (2 a 4 dígitos) y el número.
  if (d.length === 12) {
    const at = [2, 3, 4].find((p) => d.slice(p, p + 2) === '15')
    if (at == null) return null
    d = d.slice(0, at) + d.slice(at + 2)
  }
  if (d.length !== 10) return null
  return `https://wa.me/549${d}`
}
