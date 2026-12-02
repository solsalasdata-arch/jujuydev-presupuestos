import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage } from '../lib/api'
import type { EventItem, Expense, Quote } from '../lib/types'

export function useEventData(eventId: string | undefined) {
  const [event, setEvent] = useState<EventItem | null>(null)
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!eventId) return
    try {
      const [ev, qs, xs] = await Promise.all([api.getEvent(eventId), api.listQuotes(eventId), api.listExpenses(eventId)])
      setEvent(ev)
      setQuotes(qs)
      setExpenses(xs)
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    setLoading(true)
    void reload()
  }, [reload])

  return { event, quotes, expenses, loading, error, reload, setEvent }
}
