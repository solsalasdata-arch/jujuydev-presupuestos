import { ArrowRight, CalendarDays, Eye, EyeOff, Handshake } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api, errorMessage } from '../lib/api'
import { formatDateRange, formatMoney } from '../lib/format'
import type { PublicEvent } from '../lib/types'
import { Empty, ErrorBox, Loading } from '../components/States'

export function Home() {
  const { session } = useAuth()
  const [events, setEvents] = useState<PublicEvent[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const visibleEvents = events?.filter((event) => event.is_public || session?.isOrganizer)

  useEffect(() => {
    let active = true
    api.public
      .listEvents()
      .then((items) => {
        if (!active) return
        setEvents(items)
        setError(null)
      })
      .catch((err) => { if (active) setError(errorMessage(err)) })
    return () => { active = false }
  }, [session])

  return (
    <div className="space-y-8">
      <section className="space-y-3 py-4 text-center sm:py-8">
        <p className="text-xs font-semibold tracking-[0.2em] text-violet-600 uppercase">Comunidad JujuyDev</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Presupuestos <span className="text-sol-gradient">transparentes</span> para eventos tech
        </h1>
        <p className="mx-auto max-w-2xl text-slate-600">
          Cada aporte de sponsors se rinde con cotizaciones y gastos reales. Elegí un evento para ver su rendición de cuentas.
        </p>
      </section>

      {error && <ErrorBox message={error} />}
      {!visibleEvents && !error && <Loading />}
      {visibleEvents?.length === 0 && (
        <Empty icon={<CalendarDays size={32} />} title="Todavía no hay eventos publicados">
          {session?.isOrganizer ? (
            <Link to="/organizador" className="text-violet-700 hover:underline">
              Crear el primero
            </Link>
          ) : (
            'Volvé pronto.'
          )}
        </Empty>
      )}
      {visibleEvents && visibleEvents.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEvents.map((ev) => (
            <Link key={ev.id} to={`/evento/${ev.id}`} className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold text-slate-900 group-hover:text-violet-700">{ev.name}</h2>
                {ev.is_public ? (
                  <Eye size={16} className="shrink-0 text-emerald-600" aria-label="Público" />
                ) : (
                  <EyeOff size={16} className="shrink-0 text-slate-400" aria-label="Privado" />
                )}
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                <CalendarDays size={14} /> {formatDateRange(ev.start_date, ev.end_date)}
              </p>
              {ev.sponsor_name && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                  <Handshake size={14} /> {ev.sponsor_name}
                </p>
              )}
              <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-4">
                <div>
                  <p className="text-xs text-slate-500">Presupuesto</p>
                  <p className="font-bold text-slate-900">{formatMoney(ev.sponsor_budget, ev.currency)}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-violet-700">
                  Ver rendición <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
