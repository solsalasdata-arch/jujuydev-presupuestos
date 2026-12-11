import { CalendarDays, Eye, EyeOff, Plus, Settings2, UserX } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router-dom'
import { EventForm } from '../components/EventForm'
import { Modal } from '../components/Modal'
import { Empty, ErrorBox, Loading } from '../components/States'
import { useAuth } from '../context/AuthContext'
import { api, errorMessage } from '../lib/api'
import { formatDateRange, formatMoney } from '../lib/format'
import type { EventItem } from '../lib/types'
import { OrganizerLogin } from './OrganizerLogin'

/** Protege todas las rutas /organizador/*. */
export function OrganizerGuard() {
  const { ready, session, signOut } = useAuth()
  if (!ready) return <Loading />
  if (!session) return <OrganizerLogin />
  if (!session.isOrganizer)
    return (
      <div className="card mx-auto max-w-lg space-y-3 p-6 text-center">
        <UserX className="mx-auto text-slate-400" size={32} />
        <h1 className="text-lg font-semibold text-slate-900">Tu usuario no está habilitado como organizador</h1>
        <p className="text-sm text-slate-600">
          Pedile a quien administra el proyecto de Supabase que ejecute:
        </p>
        <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3 text-left text-xs text-emerald-300">
          {`insert into public.organizers (user_id)\nselect id from auth.users where email = '${session.email ?? 'tu-mail'}';`}
        </pre>
        <button type="button" className="btn-secondary" onClick={() => void signOut()}>
          Cerrar sesión
        </button>
      </div>
    )
  return (
    <>
      {api.mode === 'supabase' && <ReceiptCleanupStatus />}
      <Outlet />
    </>
  )
}

function ReceiptCleanupStatus() {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    const run = () => void api.cleanupReceipts().then(
      () => { if (active) setFailed(false) },
      () => { if (active) setFailed(true) },
    )
    run()
    const timer = window.setInterval(run, 60_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  return failed && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-amber-900" role="status">
    No se pudo completar la limpieza de boletas. Los archivos siguen privados y el panel volverá a intentarlo.
  </p>
}

export function OrganizerHome() {
  const navigate = useNavigate()
  const [events, setEvents] = useState<EventItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const load = useCallback(() => {
    api
      .listEvents()
      .then(setEvents)
      .catch((err) => setError(errorMessage(err)))
  }, [])
  useEffect(load, [load])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-violet-600 uppercase">Modo organizador</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Mis eventos</h1>
        </div>
        <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
          <Plus size={16} /> Nuevo evento
        </button>
      </div>
      {error && <ErrorBox message={error} />}
      {!events && !error && <Loading />}
      {events?.length === 0 && (
        <Empty icon={<CalendarDays size={32} />} title="No hay eventos">
          Creá un evento y asignale el monto del sponsor.
        </Empty>
      )}
      {events && events.length > 0 && (
        <div className="card divide-y divide-slate-100">
          {events.map((ev) => (
            <Link
              key={ev.id}
              to={`/organizador/evento/${ev.id}`}
              className="flex flex-col gap-2 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="flex items-center gap-2 font-semibold text-slate-900">
                  {ev.name}
                  {ev.is_public ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      <Eye size={11} /> Público
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      <EyeOff size={11} /> Privado
                    </span>
                  )}
                </p>
                <p className="text-sm text-slate-500">
                  {formatDateRange(ev.start_date, ev.end_date)}
                  {ev.sponsor_name ? ` · ${ev.sponsor_name}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold text-slate-900">{formatMoney(ev.sponsor_budget, ev.currency)}</span>
                <Settings2 size={16} className="text-slate-400" />
              </div>
            </Link>
          ))}
        </div>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title="Nuevo evento" size="lg">
        <EventForm
          submitLabel="Crear evento"
          onCancel={() => setCreating(false)}
          onSubmit={async (input) => {
            const ev = await api.createEvent(input)
            navigate(`/organizador/evento/${ev.id}`)
          }}
        />
      </Modal>
    </div>
  )
}
