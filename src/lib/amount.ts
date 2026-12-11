/** Acepta "1.500.000,50", "1500000.5" o "1,500,000.50". */
export function parseAmount(raw: string): number {
  const s = raw.trim()
  let normalized: string
  if (/^-?(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(s)) {
    normalized = s.replace(',', '.')
  } else if (/^-?\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(s)) {
    normalized = s.replace(/\./g, '').replace(',', '.')
  } else if (/^-?\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(s) || /^-?\d{1,3}(?:,\d{3}){2,}$/.test(s)) {
    normalized = s.replace(/,/g, '')
  } else {
    return NaN
  }
  const value = Number(normalized)
  return Math.abs(value) <= 999_999_999_999.99 ? value : NaN
}
