import { Check, Globe, Link2, Lock } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CategoryCharts } from '../components/CategoryCharts'
import { EventHeader } from '../components/EventHeader'
import { ExpensesTable } from '../components/ExpensesTable'
import { ExportButtons } from '../components/ExportButtons'
import { QuotesOverview } from '../components/QuotesOverview'
import { ReceiptModal } from '../components/ReceiptModal'
import { ErrorBox, Loading } from '../components/States'
import { SummaryCards } from '../components/SummaryCards'
import { useAuth } from '../context/AuthContext'
import { useEventData } from '../hooks/useEventData'
import { computeSummary } from '../lib/summary'
import type { Expense } from '../lib/types'

export function PublicEvent() {
  const { id } = useParams()
  const { session } = useAuth()
  const { event, quotes, expenses, loading, error } = useEventData(id)
  const [viewing, setViewing] = useState<Expense | null>(null)
  const [copied, setCopied] = useState(false)
  const summary = useMemo(() => (event ? computeSummary(event, expenses, quotes) : null), [event, expenses, quotes])

  if (loading) return <Loading />
  if (error) return <ErrorBox message={error} />
  if (!event || !summary)
    return (
      <div className="card mx-auto max-w-md space-y-3 p-8 text-center">
        <Lock className="mx-auto text-slate-400" size={32} />
        <h1 className="text-lg font-semibold text-slate-900">Evento no encontrado</h1>
        <p className="text-sm text-slate-500">El link no existe o el evento todavía no fue publicado por la organización.</p>
        <Link to="/" className="btn-secondary">
          Ver todos los eventos
        </Link>
      </div>
    )

  const share = async () => {
    await navigator.clipboard?.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      <EventHeader
        event={event}
        eyebrow={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Globe size={13} /> Modo transparencia · vista pública
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={share} className="btn border border-white/20 bg-white/10 text-white hover:bg-white/20">
              {copied ? <Check size={16} /> : <Link2 size={16} />} {copied ? 'Link copiado' : 'Compartir'}
            </button>
            {session?.isOrganizer && (
              <Link to={`/organizador/evento/${event.id}`} className="btn bg-white text-slate-900 hover:bg-slate-100">
                Administrar
              </Link>
            )}
          </div>
        }
      />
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
            <p className="text-sm text-slate-500">Tocá el ícono de boleta para ver el comprobante original.</p>
          </div>
          <ExportButtons event={event} summary={summary} expenses={expenses} quotes={quotes} />
        </div>
        <ExpensesTable expenses={expenses} currency={event.currency} onViewReceipt={setViewing} />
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

      <ReceiptModal expense={viewing} currency={event.currency} onClose={() => setViewing(null)} />
    </div>
  )
}
