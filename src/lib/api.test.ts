import { expect, it, vi } from 'vitest'
import { api } from './api'

const { listEvents, subscribe, unsubscribe } = vi.hoisted(() => ({
  listEvents: vi.fn().mockResolvedValue([]),
  subscribe: vi.fn(),
  unsubscribe: vi.fn(),
}))

vi.mock('./runtimeConfig', () => ({ appConfig: { mode: 'demo' } }))
vi.mock('./localApi', () => ({ localApi: { public: { listEvents }, onAuthChange: subscribe } }))
vi.mock('./supabaseApi', () => { throw new Error('The inactive adapter should not load') })

it('uses only the configured adapter for public reads', async () => {
  expect(api.mode).toBe('demo')
  await expect(api.public.listEvents()).resolves.toEqual([])
  expect(listEvents).toHaveBeenCalledOnce()
})

it('cleans up active subscriptions and skips ones canceled before loading', async () => {
  subscribe.mockReturnValue(unsubscribe)
  const canceled = vi.fn()
  const active = vi.fn()
  api.onAuthChange(canceled)()
  const stop = api.onAuthChange(active)
  await vi.waitFor(() => expect(subscribe).toHaveBeenCalledWith(active))
  expect(subscribe).toHaveBeenCalledTimes(1)
  stop()
  expect(unsubscribe).toHaveBeenCalledOnce()
})
