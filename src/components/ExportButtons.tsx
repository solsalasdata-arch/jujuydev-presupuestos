import { FileDown, FileSpreadsheet, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { exportCsv, exportPdf } from '../lib/export'
import type { EventSummary } from '../lib/summary'
import type { PublicEvent, PublicExpense, PublicQuote } from '../lib/types'

interface Props {
  event: PublicEvent
  summary: EventSummary
  expenses: PublicExpense[]
  quotes: PublicQuote[]
}

export function ExportButtons({ event, summary, expenses, quotes }: Props) {
  const [busy, setBusy] = useState(false)
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-secondary" onClick={() => exportCsv(event, summary, expenses, quotes)}>
        <FileSpreadsheet size={16} /> CSV
      </button>
      <button
        type="button"
        className="btn-primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            await exportPdf(event, summary, expenses, quotes)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />} PDF
      </button>
    </div>
  )
}
