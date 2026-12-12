import { expect, it } from 'vitest'
import { validateReceipt } from './receiptValidation'

it('accepts supported types at the storage limit', () => {
  for (const type of ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']) {
    expect(validateReceipt({ type, size: 10 * 1024 * 1024 })).toBeNull()
  }
})

it('rejects empty, over-limit and unsupported receipts', () => {
  expect(validateReceipt({ type: 'image/png', size: 0 })).toMatch(/vacío/)
  expect(validateReceipt({ type: 'image/png', size: 10 * 1024 * 1024 + 1 })).toMatch(/10 MB/)
  expect(validateReceipt({ type: 'image/svg+xml', size: 100 })).toMatch(/formato/)
})
