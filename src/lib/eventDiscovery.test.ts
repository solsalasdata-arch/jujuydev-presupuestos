import { expect, it } from 'vitest'
import { eventMetadata, matchesEvent } from './eventDiscovery'
import type { PublicEvent } from './types'

const event: PublicEvent = {
  id: 'sample', name: 'Tecnología Abierta', description: null, location: 'San Salvador de Jujuy',
  start_date: null, end_date: null, sponsor_name: 'Comunidad Norte', sponsor_budget: 0,
  currency: 'ARS', is_public: true,
}

it('finds events across fields without requiring accents, case or an exact phrase', () => {
  expect(matchesEvent(event, '  JUJUY tecnologia   norte ')).toBe(true)
  expect(matchesEvent(event, 'tecnología Salta')).toBe(false)
  expect(matchesEvent(event, ' ')).toBe(true)
})

it('only includes published event names in metadata', () => {
  expect(eventMetadata(event)).toMatchObject({ indexable: true, title: 'Tecnología Abierta · Rendición · JujuyDev' })
  expect(eventMetadata({ ...event, is_public: false })).toEqual(eventMetadata(null))
  expect(eventMetadata(null)).toEqual({ title: 'Rendición · JujuyDev', description: null, indexable: false })
})
