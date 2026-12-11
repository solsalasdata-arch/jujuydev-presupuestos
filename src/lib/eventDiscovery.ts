import type { PublicEvent } from './types'

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

export function matchesEvent(event: PublicEvent, query: string) {
  const searchable = normalize([event.name, event.location, event.sponsor_name].join(' '))
  return normalize(query.trim()).split(/\s+/).every((term) => searchable.includes(term))
}

export function eventMetadata(event: PublicEvent | null) {
  if (!event?.is_public) {
    return { title: 'Rendición · JujuyDev', description: null, indexable: false }
  }
  return {
    title: `${event.name} · Rendición · JujuyDev`,
    description: `Rendición pública de ${event.name}: presupuesto, gastos y cotizaciones de JujuyDev.`,
    indexable: true,
  }
}
