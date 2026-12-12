const receiptTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
export const receiptAccept = receiptTypes.join(',')

export function validateReceipt(file: Pick<File, 'type' | 'size'>) {
  if (file.size === 0) return 'El comprobante está vacío.'
  if (file.size > 10 * 1024 * 1024) return 'El comprobante supera los 10 MB.'
  if (!receiptTypes.includes(file.type)) return 'Elegí un comprobante en formato JPG, PNG, WebP, HEIC, HEIF o PDF.'
  return null
}
