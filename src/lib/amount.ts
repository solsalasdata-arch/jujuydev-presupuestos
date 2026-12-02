/** Acepta "1.500.000,50", "1500000.5" o "1,500,000.50". */
export function parseAmount(raw: string): number {
  const s = raw.replace(/[^\d.,-]/g, '')
  if (!s) return NaN
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  let normalized: string
  if (lastComma > lastDot) normalized = s.replace(/\./g, '').replace(',', '.')
  else if (lastDot > lastComma && (s.match(/\./g)?.length ?? 0) > 1) normalized = s.replace(/\./g, '')
  else if (lastDot > lastComma && /\.\d{3}$/.test(s) && lastComma === -1) normalized = s.replace(/\./g, '')
  else normalized = s.replace(/,/g, '')
  return Number(normalized)
}
