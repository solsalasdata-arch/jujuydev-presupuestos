import { useEffect, useRef, useState } from 'react'
import { formatMoney } from '../lib/format'
import type { EventSummary } from '../lib/summary'
import type { Currency } from '../lib/types'

export function CategoryCharts({ summary, currency, defer = false }: { summary: EventSummary; currency: Currency; defer?: boolean }) {
  const section = useRef<HTMLElement>(null)
  const [plots, setPlots] = useState<typeof import('./CategoryPlots') | 'error' | null>(null)
  const pieData = summary.byCategory.filter((c) => c.spent > 0)
  const hasQuotes = summary.byCategory.some((c) => c.quoted > 0)

  useEffect(() => {
    let active = true
    const load = () => {
      void import('./CategoryPlots').then(
        (module) => { if (active) setPlots(module) },
        () => { if (active) setPlots('error') },
      )
    }
    const element = section.current
    let observer: IntersectionObserver | undefined
    if (defer && element && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(([entry], observer) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        if (active) load()
      }, { rootMargin: '160px' })
      observer.observe(element)
    } else {
      load()
    }
    return () => {
      active = false
      observer?.disconnect()
    }
  }, [defer])

  const placeholder = (
    <p className="grid h-full place-items-center text-sm text-slate-500">
      {plots === 'error' ? 'No se pudo cargar el gráfico.' : 'Cargando gráfico…'}
    </p>
  )

  return (
    <section ref={section} className="grid gap-4 lg:grid-cols-5">
      <div className="card p-5 lg:col-span-2">
        <h3 className="text-sm font-semibold text-slate-900">Gastos por categoría</h3>
        {pieData.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">Todavía no hay gastos cargados.</p>
        ) : (
          <>
            <div className="h-60">
              {plots && plots !== 'error' ? <plots.DonutPlot categories={pieData} currency={currency} /> : placeholder}
            </div>
            <ul className="mt-2 space-y-1.5 text-sm">
              {pieData.map((c) => (
                <li key={c.category} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                    {c.label}
                  </span>
                  <span className="font-medium text-slate-900">
                    {formatMoney(c.spent, currency)}{' '}
                    <span className="text-xs font-normal text-slate-500">({((c.spent / summary.spent) * 100).toFixed(0)} %)</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="card p-5 lg:col-span-3">
        <h3 className="text-sm font-semibold text-slate-900">{hasQuotes ? 'Cotizado vs. gastado real' : 'Gasto por categoría'}</h3>
        <div className="mt-2 h-72">
          {plots && plots !== 'error' ? <plots.BarPlot categories={summary.byCategory} currency={currency} hasQuotes={hasQuotes} /> : placeholder}
        </div>
      </div>
    </section>
  )
}
