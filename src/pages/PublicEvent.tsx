import { Check, Globe, Link2, Lock } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CategoryCharts } from '../components/CategoryCharts'
import { EventHeader } from '../components/EventHeader'
import { ExpensesTable } from '../components/ExpensesTable'
import { ExportButtons } from '../components/ExportButtons'
import { PageMetadata } from '../components/PageMetadata'
import { QuotesOverview } from '../components/QuotesOverview'
import { ErrorBox, Loading } from '../components/States'
import { SummaryCards } from '../components/SummaryCards'
import { useAuth } from '../context/AuthContext'
import { useEventData } from '../hooks/useEventData'
import { api } from '../lib/api'
import { eventMetadata } from '../lib/eventDiscovery'
import { computeSummary } from '../lib/summary'

export function PublicEvent() {
  const { id } = useParams()
  const { session } = useAuth()
  const { event, quotes, expenses, loading, error, reload } = useEventData(id, api.public, Boolean(session?.isOrganizer))
  const [shareResult, setShareResult] = useState<{ id: string; url: string; copied: boolean } | null>(null)
  const [retrying, setRetrying] = useState(false)
  const summary = useMemo(() => (event ? computeSummary(event, expenses, quotes) : null), [event, expenses, quotes])

  if (loading || retrying) return <><PageMetadata {...eventMetadata(null)} /><Loading /></>
  if (error) return (
    <>
      <PageMetadata {...eventMetadata(null)} />
      <ErrorBox message={error}>
        <button type="button" className="btn-secondary" onClick={async () => {
          setRetrying(true)
          try { await reload() } finally { setRetrying(false) }
        }}>Reintentar</button>
      </ErrorBox>
    </>
  )
  if (!event || event.id !== id || (!event.is_public && !session?.isOrganizer) || !summary)
    return (
      <div className="card mx-auto max-w-md space-y-3 p-8 text-center">
        <PageMetadata {...eventMetadata(null)} />
        <Lock className="mx-auto text-slate-400" size={32} />
        <h1 className="text-lg font-semibold text-slate-900">Evento no encontrado</h1>
        <p className="text-sm text-slate-500">El link no existe o el evento todavía no fue publicado por la organización.</p>
        <Link to="/" className="btn-secondary">
          Ver todos los eventos
        </Link>
      </div>
    )

  const result = shareResult?.id === event.id ? shareResult : null
  const share = async () => {
    const url = new URL(`/evento/${encodeURIComponent(event.id)}`, window.location.origin).href
    try {
      await navigator.clipboard.writeText(url)
      setShareResult({ id: event.id, url, copied: true })
    } catch {
      setShareResult({ id: event.id, url, copied: false })
    }
  }

  return (
    <div className="space-y-6">
      <PageMetadata {...eventMetadata(event)} />
      <Link to="/" className="text-sm font-medium text-violet-700 hover:underline">← Todas las rendiciones</Link>
      <EventHeader
        event={event}
        eyebrow={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-300">
            {event.is_public ? <><Globe size={13} /> Modo transparencia · vista pública</> : <><Lock size={13} /> Vista previa privada</>}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {event.is_public && (
              <button type="button" onClick={share} className="btn border border-white/20 bg-white/10 text-white hover:bg-white/20">
                {result?.copied ? <Check size={16} /> : <Link2 size={16} />} Compartir rendición
              </button>
            )}
            {session?.isOrganizer && (
              <Link to={`/organizador/evento/${event.id}`} className="btn bg-white text-slate-900 hover:bg-slate-100">
                Administrar
              </Link>
            )}
          </div>
        }
      />
      {event.is_public && result?.copied && <p role="status" className="text-sm text-emerald-800">Link copiado.</p>}
      {event.is_public && result && !result.copied && (
        <label className="card block p-4">
          <span className="label">No se pudo copiar automáticamente. Copiá este link:</span>
          <input className="input" readOnly value={result.url} onFocus={(e) => e.target.select()} />
        </label>
      )}
      {!event.is_public && (
        <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-800">
          Este evento es privado: solo vos lo ves porque ingresaste como organizador.
        </p>
      )}
      <SummaryCards summary={summary} currency={event.currency} />
      <CategoryCharts summary={summary} currency={event.currency} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Detalle de gastos</h2>
          </div>
          <ExportButtons event={event} summary={summary} expenses={expenses} quotes={quotes} />
        </div>
        <ExpensesTable expenses={expenses} currency={event.currency} />
      </section>

      {quotes.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Cotizaciones consultadas</h2>
            <p className="text-sm text-slate-500">Precios pedidos a proveedores antes del evento y la opción elegida en cada rubro.</p>
          </div>
          <QuotesOverview quotes={quotes} currency={event.currency} />
        </section>
      )}

    </div>
  )
}
