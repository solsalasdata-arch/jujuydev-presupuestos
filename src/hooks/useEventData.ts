import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage, type EventReader } from '../lib/api'
import type { PublicEvent, PublicExpense, PublicQuote } from '../lib/types'

export function useEventData<E extends PublicEvent, Q extends PublicQuote, X extends PublicExpense>(
  eventId: string | undefined,
  reader: EventReader<E, Q, X>,
  isOrganizer = false,
) {
  const [event, setEvent] = useState<E | null>(null)
  const [quotes, setQuotes] = useState<Q[]>([])
  const [expenses, setExpenses] = useState<X[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  const reload = useCallback(async () => {
    if (!eventId) return
    const request = ++requestId.current
    try {
      const [ev, qs, xs] = await Promise.all([reader.getEvent(eventId), reader.listQuotes(eventId), reader.listExpenses(eventId)])
      if (request !== requestId.current) return
      setEvent(ev)
      setQuotes(qs)
      setExpenses(xs)
      setError(null)
    } catch (err) {
      if (request === requestId.current) setError(errorMessage(err))
    } finally {
      if (request === requestId.current) setLoading(false)
    }
  }, [eventId, reader])

  useEffect(() => {
    setLoading(true)
    void reload()
    return () => { requestId.current += 1 }
  }, [reload, isOrganizer])

  return { event, quotes, expenses, loading, error, reload, setEvent }
}
