import { afterEach, beforeEach, expect, it, vi } from 'vitest'

function storage() {
  const entries = new Map<string, string>()
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', storage())
  vi.stubGlobal('sessionStorage', storage())
  vi.stubEnv('VITE_DEMO_ORGANIZER_KEY', 'jujuydev')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('omite los datos internos en el contrato demo y restringe las boletas al organizador', async () => {
  const { localApi } = await import('./localApi')
  const [event] = await localApi.public.listEvents()
  const [quote] = await localApi.public.listQuotes(event.id)
  const [expense] = await localApi.public.listExpenses(event.id)
  expect(Object.keys(event)).not.toContain('created_at')
  expect(Object.keys(quote)).not.toContain('notes')
  expect(Object.keys(expense)).not.toContain('receipt_path')
  await expect(localApi.listExpenses(event.id)).rejects.toThrow('Necesitás ingresar como organizador')

  await localApi.signIn('', 'jujuydev')
  const [internalExpense] = await localApi.listExpenses(event.id)
  expect(internalExpense.receipt_path).toBeTruthy()
  const path = internalExpense.receipt_path!
  await expect(localApi.downloadReceipt(path)).resolves.toBeInstanceOf(Blob)
  await expect(localApi.updateEvent(event.id, { currency: 'USD' })).rejects.toThrow('No se puede cambiar la moneda')

  await localApi.updateEvent(event.id, { is_public: false })
  expect(await localApi.public.getEvent(event.id)).toMatchObject({ is_public: false })
  await localApi.signOut()
  await expect(localApi.public.getEvent(event.id)).resolves.toBeNull()
  await expect(localApi.public.listQuotes(event.id)).resolves.toEqual([])
  await expect(localApi.public.listExpenses(event.id)).resolves.toEqual([])
  await expect(localApi.downloadReceipt(path)).rejects.toThrow('Necesitás ingresar como organizador')
})
