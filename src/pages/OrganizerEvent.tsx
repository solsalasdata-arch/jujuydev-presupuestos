import { ArrowLeft, ClipboardList, ExternalLink, LayoutDashboard, Receipt, Settings2, Trash2 } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CategoryCharts } from '../components/CategoryCharts'
import { EventForm } from '../components/EventForm'
import { EventHeader } from '../components/EventHeader'
import { type ExpenseDraft } from '../components/ExpenseForm'
import { ExpensesTab } from '../components/ExpensesTab'
import { ExportButtons } from '../components/ExportButtons'
import { QuotesTab } from '../components/QuotesTab'
import { ErrorBox, EventLoadError, Loading } from '../components/States'
import { SummaryCards } from '../components/SummaryCards'
import { useEventData } from '../hooks/useEventData'
import { api, errorMessage } from '../lib/api'
import { computeSummary } from '../lib/summary'

const TABS = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
  { id: 'cotizaciones', label: 'Cotizaciones', icon: ClipboardList },
  { id: 'gastos', label: 'Gastos', icon: Receipt },
  { id: 'evento', label: 'Evento', icon: Settings2 },
] as const
type TabId = (typeof TABS)[number]['id']

export function OrganizerEvent() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'resumen') as TabId
  const setTab = (t: TabId) => setParams(t === 'resumen' ? {} : { tab: t }, { replace: true })
  const tabsId = useId()
  const tabId = (t: TabId) => `${tabsId}-tab-${t}`
  const panelId = (t: TabId) => `${tabsId}-panel-${t}`
  const panelProps = (t: TabId) => ({
    id: panelId(t), role: 'tabpanel', 'aria-labelledby': tabId(t), tabIndex: 0, hidden: tab !== t,
  })
  const { event, quotes, expenses, loading, error, reload, setEvent } = useEventData(id, api)
  const [draft, setDraft] = useState<ExpenseDraft | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const summary = useMemo(() => (event ? computeSummary(event, expenses, quotes) : null), [event, expenses, quotes])

  if (loading) return <Loading />
  if (error) return <EventLoadError message={error} retry={reload} />
  if (!event || !summary) return <ErrorBox message="El evento no existe." />

  return (
    <div className="space-y-6">
      <Link to="/organizador" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft size={15} /> Mis eventos
      </Link>
      <EventHeader
        event={event}
        actions={
          <Link to={`/evento/${event.id}`} className="btn bg-white text-slate-900 hover:bg-slate-100">
            <ExternalLink size={16} /> Ver vista pública
          </Link>
        }
      />

      <nav className="flex gap-1 overflow-x-auto rounded-2xl bg-slate-200/60 p-1" role="tablist" aria-label="Secciones del evento">
        {TABS.map((t, index) => (
          <button
            key={t.id}
            id={tabId(t.id)}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={panelId(t.id)}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(event) => {
              const last = TABS.length - 1
              const next = event.key === 'ArrowRight' ? (index + 1) % TABS.length
                : event.key === 'ArrowLeft' ? (index + last) % TABS.length
                : event.key === 'Home' ? 0 : event.key === 'End' ? last : null
              if (next === null) return
              event.preventDefault()
              const target = TABS[next].id
              setTab(target)
              document.getElementById(tabId(target))?.focus()
            }}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
              tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <t.icon size={16} /> {t.label}
            {t.id === 'cotizaciones' && quotes.length > 0 && <Count n={quotes.length} />}
            {t.id === 'gastos' && expenses.length > 0 && <Count n={expenses.length} />}
          </button>
        ))}
      </nav>

      <div {...panelProps('resumen')}>{tab === 'resumen' && (
        <div className="space-y-6">
          <SummaryCards summary={summary} currency={event.currency} showQuoted />
          <CategoryCharts summary={summary} currency={event.currency} />
          <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">Descargá el desglose completo para enviarlo al sponsor.</p>
            <ExportButtons event={event} summary={summary} expenses={expenses} quotes={quotes} />
          </div>
        </div>
      )}</div>

      <div {...panelProps('cotizaciones')}>{tab === 'cotizaciones' && (
        <QuotesTab
          eventId={event.id}
          currency={event.currency}
          quotes={quotes}
          expenses={expenses}
          onChanged={reload}
          onRegisterExpense={(q) => {
            setDraft({ supplier: q.supplier, category: q.category, description: q.item, amount: q.amount, quote_id: q.id })
            setTab('gastos')
          }}
        />
      )}</div>

      <div {...panelProps('gastos')}>{tab === 'gastos' && (
        <ExpensesTab
          key={draft ? 'draft' : 'plain'}
          eventId={event.id}
          currency={event.currency}
          expenses={expenses}
          quotes={quotes}
          draft={draft}
          onDraftConsumed={() => setDraft(null)}
          onChanged={reload}
        />
      )}</div>

      <div {...panelProps('evento')}>{tab === 'evento' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <h2 className="mb-4 font-semibold text-slate-900">Datos del evento y sponsor</h2>
            <EventForm
              key={event.id + event.sponsor_budget + event.name}
              initial={event}
              currencyLocked={quotes.length > 0 || expenses.length > 0}
              submitLabel="Guardar cambios"
              onSubmit={async (input) => {
                setEvent(await api.updateEvent(event.id, input))
              }}
            />
          </div>
          <div className="card h-fit space-y-3 border-red-200 p-5">
            <h2 className="font-semibold text-red-700">Zona peligrosa</h2>
            <p className="text-sm text-slate-600">Eliminar el evento borra sus cotizaciones, gastos y fotos de boletas. No se puede deshacer.</p>
            {deleteError && <ErrorBox message={deleteError} />}
            <button
              type="button"
              className="btn-danger w-full"
              onClick={async () => {
                if (prompt(`Escribí el nombre del evento para confirmar:\n${event.name}`) !== event.name) return
                try {
                  await api.deleteEvent(event.id)
                  navigate('/organizador')
                } catch (err) {
                  setDeleteError(errorMessage(err))
                }
              }}
            >
              <Trash2 size={16} /> Eliminar evento
            </button>
          </div>
        </div>
      )}</div>
    </div>
  )
}

function Count({ n }: { n: number }) {
  return <span className="rounded-full bg-slate-900/10 px-1.5 text-[11px] font-semibold">{n}</span>
}
