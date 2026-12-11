import { expect, it, vi } from 'vitest'
import { readAllPages } from './pagination'

it('avanza por las filas devueltas aunque Supabase limite el tamaño solicitado', async () => {
  const records = Array.from({ length: 513 }, (_, id) => ({ id: String(id) }))
  const fetch = vi.fn(async (from: number) => ({ data: records.slice(from, from + 250), count: 513, error: null }))
  await expect(readAllPages(fetch)).resolves.toEqual(records)
  expect(fetch.mock.calls.map(([from]) => from)).toEqual([0, 250, 500])
})

it('no devuelve un total parcial si faltan filas o aparecen duplicados', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ data: [{ id: 'a' }], count: 2, error: null })
    .mockResolvedValueOnce({ data: [], count: 2, error: null })
  await expect(readAllPages(fetch)).rejects.toThrow('rendición completa')
  fetch.mockResolvedValue({ data: [{ id: 'a' }], count: 2, error: null })
  await expect(readAllPages(fetch)).rejects.toThrow('Los datos cambiaron')
})
