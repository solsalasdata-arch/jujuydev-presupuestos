import type { Api, Session } from './api'
import { categoryLabel } from './categories'
import { compressImage, fileToDataUrl } from './image'
import { validateReceipt } from './receiptValidation'
import type { Category, EventItem, Expense, ExpenseInput, PublicEvent, PublicExpense, PublicQuote, Quote, ReceiptChange } from './types'

/** Implementación "modo demo": guarda todo en localStorage (sin Supabase). */

const KEY = 'jujuydev-presupuestos:v1'
const SESSION_KEY = 'jujuydev-presupuestos:organizer'
const DEMO_KEY = (import.meta.env.VITE_DEMO_ORGANIZER_KEY as string | undefined) || 'jujuydev'

interface Db {
  events: EventItem[]
  quotes: Quote[]
  expenses: Expense[]
}

const listeners = new Set<() => void>()
function uid() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
const now = () => new Date().toISOString()
const delay = <T>(v: T) => new Promise<T>((r) => setTimeout(() => r(structuredClone(v)), 60))

function load(): Db {
  const raw = localStorage.getItem(KEY)
  if (raw) {
    try {
      return JSON.parse(raw) as Db
    } catch {
      /* se regenera el seed */
    }
  }
  const db = seed()
  save(db)
  return db
}

function save(db: Db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    throw new Error('El almacenamiento local está lleno. Configurá Supabase para guardar más boletas.')
  }
}

function isOrganizer() {
  return sessionStorage.getItem(SESSION_KEY) === '1'
}

function requireOrganizer() {
  if (!isOrganizer()) throw new Error('Necesitás ingresar como organizador')
}

async function receiptData(change?: ReceiptChange): Promise<string | null | undefined> {
  if (change?.file) {
    const reason = validateReceipt(change.file)
    if (reason) throw new Error(reason)
    const small = change.file.type === 'application/pdf' ? change.file : await compressImage(change.file, 1100, 0.72)
    return fileToDataUrl(small)
  }
  if (change?.remove) return null
  return undefined
}

function find<T extends { id: string }>(rows: T[], id: string): T {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new Error('Registro inexistente')
  return row
}

const visible = (event: EventItem) => event.is_public || isOrganizer()

function toPublicEvent({ id, name, description, location, start_date, end_date, sponsor_name, sponsor_budget, currency, is_public }: EventItem): PublicEvent {
  return { id, name, description, location, start_date, end_date, sponsor_name, sponsor_budget, currency, is_public }
}

function toPublicQuote({ id, event_id, category, supplier, item, amount, quoted_at, is_selected }: Quote): PublicQuote {
  return { id, event_id, category, supplier, item, amount, quoted_at, is_selected }
}

function toPublicExpense({ id, event_id, expense_date, supplier, category, description, amount }: Expense): PublicExpense {
  return { id, event_id, expense_date, supplier, category, description, amount }
}

const sortEvents = (a: EventItem, b: EventItem) => (b.start_date ?? '').localeCompare(a.start_date ?? '')
const sortQuotes = (a: Quote, b: Quote) => a.category.localeCompare(b.category) || a.amount - b.amount
const sortExpenses = (a: Expense, b: Expense) => b.expense_date.localeCompare(a.expense_date) || b.created_at.localeCompare(a.created_at)

function validateExpenseQuote(db: Db, expense: ExpenseInput) {
  if (expense.quote_id && !db.quotes.some(
    (quote) => quote.id === expense.quote_id && quote.event_id === expense.event_id && quote.category === expense.category,
  )) throw new Error('La cotización debe corresponder al evento y a la categoría del gasto.')
}

export const localApi: Api = {
  mode: 'demo',
  public: {
    async listEvents() {
      return delay(load().events.filter(visible).sort(sortEvents).map(toPublicEvent))
    },
    async getEvent(id) {
      const event = load().events.find((e) => e.id === id && visible(e))
      return delay(event ? toPublicEvent(event) : null)
    },
    async listQuotes(eventId) {
      const db = load()
      if (!db.events.some((e) => e.id === eventId && visible(e))) return delay([])
      return delay(db.quotes.filter((q) => q.event_id === eventId).sort(sortQuotes).map(toPublicQuote))
    },
    async listExpenses(eventId) {
      const db = load()
      if (!db.events.some((e) => e.id === eventId && visible(e))) return delay([])
      return delay(db.expenses.filter((x) => x.event_id === eventId).sort(sortExpenses).map(toPublicExpense))
    },
  },

  async getSession() {
    return isOrganizer() ? { email: null, isOrganizer: true } : null
  },
  async signIn(_email, password) {
    if (password !== DEMO_KEY) throw new Error('Clave de organizador incorrecta')
    sessionStorage.setItem(SESSION_KEY, '1')
    listeners.forEach((l) => l())
    return { email: null, isOrganizer: true } satisfies Session
  },
  async signOut() {
    sessionStorage.removeItem(SESSION_KEY)
    listeners.forEach((l) => l())
  },
  onAuthChange(cb) {
    listeners.add(cb)
    return () => listeners.delete(cb)
  },

  async listEvents() {
    requireOrganizer()
    return delay(load().events.sort(sortEvents))
  },
  async getEvent(id) {
    requireOrganizer()
    const ev = load().events.find((e) => e.id === id)
    return delay(ev ?? null)
  },
  async createEvent(input) {
    requireOrganizer()
    const db = load()
    const ev: EventItem = { ...input, id: uid(), created_at: now() }
    db.events.push(ev)
    save(db)
    return delay(ev)
  },
  async updateEvent(id, patch) {
    requireOrganizer()
    const db = load()
    const ev = find(db.events, id)
    if (
      patch.currency && patch.currency !== ev.currency &&
      (db.quotes.some((q) => q.event_id === id) || db.expenses.some((x) => x.event_id === id))
    ) {
      throw new Error('No se puede cambiar la moneda si hay cotizaciones o gastos.')
    }
    Object.assign(ev, patch)
    save(db)
    return delay(ev)
  },
  async deleteEvent(id) {
    requireOrganizer()
    const db = load()
    db.events = db.events.filter((e) => e.id !== id)
    db.quotes = db.quotes.filter((q) => q.event_id !== id)
    db.expenses = db.expenses.filter((x) => x.event_id !== id)
    save(db)
  },

  async listQuotes(eventId) {
    requireOrganizer()
    return delay(load().quotes.filter((q) => q.event_id === eventId).sort(sortQuotes))
  },
  async createQuote(input) {
    requireOrganizer()
    const db = load()
    const q: Quote = { ...input, id: uid(), is_selected: false, created_at: now() }
    db.quotes.push(q)
    save(db)
    return delay(q)
  },
  async updateQuote(id, patch) {
    requireOrganizer()
    const db = load()
    const q = find(db.quotes, id)
    if (((patch.event_id ?? q.event_id) !== q.event_id || (patch.category ?? q.category) !== q.category) &&
        db.expenses.some((expense) => expense.quote_id === id)) {
      throw new Error('No se puede cambiar el evento o categoría de una cotización vinculada a un gasto.')
    }
    if (patch.category && patch.category !== q.category) q.is_selected = false
    Object.assign(q, patch)
    save(db)
    return delay(q)
  },
  async deleteQuote(id) {
    requireOrganizer()
    const db = load()
    db.quotes = db.quotes.filter((q) => q.id !== id)
    db.expenses.forEach((x) => {
      if (x.quote_id === id) x.quote_id = null
    })
    save(db)
  },
  async toggleQuoteSelection(id) {
    requireOrganizer()
    const db = load()
    const q = find(db.quotes, id)
    const next = !q.is_selected
    db.quotes.forEach((o) => {
      if (o.event_id === q.event_id && o.category === q.category) o.is_selected = false
    })
    q.is_selected = next
    save(db)
  },

  async listExpenses(eventId) {
    requireOrganizer()
    return delay(load().expenses.filter((x) => x.event_id === eventId).sort(sortExpenses))
  },
  async createExpense(input, receipt) {
    requireOrganizer()
    const data = await receiptData(receipt)
    const db = load()
    validateExpenseQuote(db, input)
    const x: Expense = { ...input, id: uid(), receipt_path: data ?? null, created_at: now() }
    db.expenses.push(x)
    save(db)
    return delay(x)
  },
  async updateExpense(id, patch, receipt) {
    requireOrganizer()
    const data = await receiptData(receipt)
    const db = load()
    const x = find(db.expenses, id)
    validateExpenseQuote(db, { ...x, ...patch })
    Object.assign(x, patch)
    if (data !== undefined) x.receipt_path = data
    save(db)
    return delay(x)
  },
  async deleteExpense(id) {
    requireOrganizer()
    const db = load()
    db.expenses = db.expenses.filter((x) => x.id !== id)
    save(db)
  },
  async downloadReceipt(path) {
    requireOrganizer()
    if (!path.startsWith('data:')) throw new Error('No se encontró la boleta')
    return (await fetch(path)).blob()
  },
  async cleanupReceipts() {},
}

// ---------------------------------------------------------------------------
// Datos de ejemplo
// ---------------------------------------------------------------------------

function fakeReceipt(supplier: string, category: Category, date: string, amount: number, lines: [string, number][]) {
  const fmt = (n: number) => '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: 2 })
  const rows = lines
    .map(
      ([label, value], i) =>
        `<text x="30" y="${210 + i * 30}" font-size="18">${label}</text><text x="390" y="${210 + i * 30}" font-size="18" text-anchor="end">${fmt(value)}</text>`,
    )
    .join('')
  const y = 230 + lines.length * 30
  const [yy, mm, dd] = date.split('-')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="${y + 140}" viewBox="0 0 420 ${y + 140}" font-family="Courier New, monospace" fill="#1f2937">
<rect width="100%" height="100%" fill="#fffdf5"/>
<text x="210" y="50" font-size="24" font-weight="bold" text-anchor="middle">${supplier.toUpperCase()}</text>
<text x="210" y="80" font-size="15" text-anchor="middle">CUIT 30-71234567-8 · San Salvador de Jujuy</text>
<text x="210" y="110" font-size="16" text-anchor="middle">FACTURA C · N° 0003-000${Math.floor(amount) % 9000 + 1000}</text>
<text x="30" y="150" font-size="16">Fecha: ${dd}/${mm}/${yy}</text>
<text x="30" y="172" font-size="16">Rubro: ${categoryLabel(category)}</text>
<line x1="30" y1="185" x2="390" y2="185" stroke="#1f2937" stroke-dasharray="6 4"/>
${rows}
<line x1="30" y1="${y}" x2="390" y2="${y}" stroke="#1f2937" stroke-dasharray="6 4"/>
<text x="30" y="${y + 40}" font-size="22" font-weight="bold">TOTAL</text>
<text x="390" y="${y + 40}" font-size="22" font-weight="bold" text-anchor="end">${fmt(amount)}</text>
<text x="210" y="${y + 100}" font-size="14" text-anchor="middle">¡Gracias por su compra!</text>
</svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

function seed(): Db {
  const eventId = uid()
  const ts = now()
  const event: EventItem = {
    id: eventId,
    name: 'Hackathon D3 Pack con Solana',
    description:
      'Hackathon de 2 días de la comunidad JujuyDev con el D3 Pack de Solana: workshops, mentorías y premios para los mejores proyectos.',
    location: 'San Salvador de Jujuy',
    start_date: '2026-12-12',
    end_date: '2026-12-13',
    sponsor_name: 'Solana Foundation',
    sponsor_budget: 1500000,
    currency: 'ARS',
    is_public: true,
    created_at: ts,
  }
  const q = (category: Category, supplier: string, item: string, amount: number, quoted_at: string, is_selected = false): Quote => ({
    id: uid(),
    event_id: eventId,
    category,
    supplier,
    item,
    amount,
    quoted_at,
    notes: null,
    is_selected,
    created_at: ts,
  })
  const quotes = [
    q('coffee_break', 'Panadería El Molino', 'Coffee break 60 personas x 2 días', 180000, '2026-11-20', true),
    q('coffee_break', 'Café de la Plaza', 'Coffee break 60 personas x 2 días', 225000, '2026-11-21'),
    q('almuerzo', 'Rotisería Doña Rosa', 'Almuerzo 60 viandas x 2 días', 420000, '2026-11-20', true),
    q('almuerzo', 'Catering Andino', 'Almuerzo 60 viandas x 2 días', 510000, '2026-11-22'),
    q('logistica', 'Imprenta Norte', 'Banners + 80 credenciales', 95000, '2026-11-19', true),
    q('logistica', 'Gráfica Express', 'Banners + 80 credenciales', 118000, '2026-11-19'),
    q('premios', 'TecnoJujuy', '3 kits de hardware para ganadores', 450000, '2026-11-23', true),
  ]
  const sel = (cat: Category) => quotes.find((x) => x.category === cat && x.is_selected)?.id ?? null
  const x = (
    expense_date: string,
    supplier: string,
    category: Category,
    description: string,
    lines: [string, number][],
  ): Expense => {
    const amount = lines.reduce((s, [, v]) => s + v, 0)
    return {
      id: uid(),
      event_id: eventId,
      expense_date,
      supplier,
      category,
      description,
      amount,
      receipt_path: fakeReceipt(supplier, category, expense_date, amount, lines),
      quote_id: sel(category),
      created_at: ts,
    }
  }
  const expenses = [
    x('2026-12-10', 'Imprenta Norte', 'logistica', 'Banners y credenciales', [
      ['2 banners roll-up', 62000],
      ['80 credenciales PVC', 36500],
    ]),
    x('2026-12-12', 'Panadería El Molino', 'coffee_break', 'Coffee break día 1', [
      ['Medialunas x 10 doc.', 38000],
      ['Café / té / mate', 29000],
      ['Jugos y agua', 25000],
    ]),
    x('2026-12-12', 'Rotisería Doña Rosa', 'almuerzo', 'Viandas día 1', [
      ['60 viandas', 198000],
      ['Bebidas', 12000],
    ]),
    x('2026-12-13', 'Panadería El Molino', 'coffee_break', 'Coffee break día 2', [
      ['Facturas x 10 doc.', 36000],
      ['Café / té / mate', 29000],
      ['Frutas', 22000],
    ]),
  ]
  return { events: [event], quotes, expenses }
}
