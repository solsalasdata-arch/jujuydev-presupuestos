import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { errorMessage, type EventReader } from '../lib/api'
import type { PublicEvent, PublicExpense, PublicQuote } from '../lib/types'

async function readEvent<E extends PublicEvent, Q extends PublicQuote, X extends PublicExpense>(
  reader: EventReader<E, Q, X>, id: string,
) {
  return Promise.all([reader.getEvent(id), reader.listQuotes(id), reader.listExpenses(id)])
}

export function useEventData<E extends PublicEvent, Q extends PublicQuote, X extends PublicExpense>(
  eventId: string | undefined,
  reader: EventReader<E, Q, X>,
  isOrganizer = false,
) {
  const query = useMemo(() => ({ eventId, reader, isOrganizer }), [eventId, reader, isOrganizer])
  const [result, setResult] = useState<{
    query: typeof query
    data: { event: E | null; quotes: Q[]; expenses: X[] } | null
    error: string | null
  } | null>(null)
  const activeQuery = useRef<typeof query | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const { eventId, reader } = query
    if (!eventId || activeQuery.current !== query) return
    const request = ++requestId.current
    await readEvent(reader, eventId).then(([event, quotes, expenses]) => {
      if (request === requestId.current) setResult({ query, data: { event, quotes, expenses }, error: null })
    }, (err: unknown) => {
      if (request === requestId.current) setResult({ query, data: null, error: errorMessage(err) })
    })
  }, [query])

  useEffect(() => {
    activeQuery.current = query
    void load()
    return () => {
      activeQuery.current = null
      requestId.current += 1
    }
  }, [load, query])

  const setEvent = (event: E) => setResult((previous) => previous?.query === query && previous.data
    ? { ...previous, data: { ...previous.data, event } }
    : previous)
  const current = result?.query === query ? result : null
  return {
    event: current?.data?.event ?? null,
    quotes: current?.data?.quotes ?? [],
    expenses: current?.data?.expenses ?? [],
    loading: Boolean(eventId) && !current,
    error: current?.error ?? null,
    reload: load,
    setEvent,
  }
}
