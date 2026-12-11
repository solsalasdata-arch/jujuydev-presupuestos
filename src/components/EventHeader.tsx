import { CalendarDays, Handshake, MapPin } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatDateRange } from '../lib/format'
import type { PublicEvent } from '../lib/types'

export function EventHeader({ event, actions, eyebrow }: { event: PublicEvent; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-6 text-white sm:p-8">
      <div className="bg-sol-gradient pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-30 blur-3xl" />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-3">
          {eyebrow}
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{event.name}</h1>
          {event.description && <p className="max-w-2xl text-sm text-slate-300">{event.description}</p>}
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={15} /> {formatDateRange(event.start_date, event.end_date)}
            </span>
            {event.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} /> {event.location}
              </span>
            )}
            {event.sponsor_name && (
              <span className="inline-flex items-center gap-1.5">
                <Handshake size={15} /> Sponsor: <strong className="text-white">{event.sponsor_name}</strong>
              </span>
            )}
          </div>
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
    </div>
  )
}
