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
  const [event, setEvent] = useState<E | null>(null)
  const [quotes, setQuotes] = useState<Q[]>([])
  const [expenses, setExpenses] = useState<X[]>([])
  const query = useMemo(() => ({ eventId, reader, isOrganizer }), [eventId, reader, isOrganizer])
  const [loaded, setLoaded] = useState<typeof query | null>(null)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const { eventId, reader } = query
    if (!eventId) return
    const request = ++requestId.current
    await readEvent(reader, eventId).then(([ev, qs, xs]) => {
      if (request !== requestId.current) return
      setEvent(ev)
      setQuotes(qs)
      setExpenses(xs)
      setError(null)
    }, (err: unknown) => {
      if (request === requestId.current) setError(errorMessage(err))
    }).finally(() => {
      if (request === requestId.current) setLoaded(query)
    })
  }, [query])

  useEffect(() => {
    void load()
    return () => { requestId.current += 1 }
  }, [load])

  return { event, quotes, expenses, loading: Boolean(eventId) && loaded !== query, error, reload: load, setEvent }
}
