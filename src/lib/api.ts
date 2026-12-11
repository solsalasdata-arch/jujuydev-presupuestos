import { appConfig } from './runtimeConfig'
import type { EventInput, EventItem, Expense, ExpenseInput, PublicEvent, PublicExpense, PublicQuote, Quote, QuoteInput, ReceiptChange } from './types'

export interface Session {
  email: string | null
  isOrganizer: boolean
}

export interface EventReader<E extends PublicEvent, Q extends PublicQuote, X extends PublicExpense> {
  listEvents(): Promise<E[]>
  getEvent(id: string): Promise<E | null>
  listQuotes(eventId: string): Promise<Q[]>
  listExpenses(eventId: string): Promise<X[]>
}

export interface Api extends EventReader<EventItem, Quote, Expense> {
  mode: 'supabase' | 'demo'
  public: EventReader<PublicEvent, PublicQuote, PublicExpense>
  // Auth
  getSession(): Promise<Session | null>
  signIn(email: string, password: string): Promise<Session>
  signOut(): Promise<void>
  onAuthChange(cb: () => void): () => void
  // Eventos
  createEvent(input: EventInput): Promise<EventItem>
  updateEvent(id: string, patch: Partial<EventInput>): Promise<EventItem>
  deleteEvent(id: string): Promise<void>
  // Cotizaciones
  createQuote(input: QuoteInput): Promise<Quote>
  updateQuote(id: string, patch: Partial<QuoteInput>): Promise<Quote>
  deleteQuote(id: string): Promise<void>
  toggleQuoteSelection(id: string): Promise<void>
  // Gastos
  createExpense(input: ExpenseInput, receipt?: ReceiptChange): Promise<Expense>
  updateExpense(id: string, patch: Partial<ExpenseInput>, receipt?: ReceiptChange): Promise<Expense>
  deleteExpense(id: string): Promise<void>
  downloadReceipt(path: string): Promise<Blob>
  cleanupReceipts(): Promise<void>
}

const mode = appConfig.mode === 'demo' ? 'demo' : 'supabase'

function loadApi() {
  return mode === 'demo'
    ? import('./localApi').then(({ localApi }) => localApi)
    : import('./supabaseApi').then(({ supabaseApi }) => supabaseApi)
}

export const api: Api = {
  mode,
  public: {
    listEvents: () => loadApi().then(({ public: reader }) => reader.listEvents()),
    getEvent: (id) => loadApi().then(({ public: reader }) => reader.getEvent(id)),
    listQuotes: (id) => loadApi().then(({ public: reader }) => reader.listQuotes(id)),
    listExpenses: (id) => loadApi().then(({ public: reader }) => reader.listExpenses(id)),
  },
  getSession: () => loadApi().then((api) => api.getSession()),
  signIn: (...args) => loadApi().then((api) => api.signIn(...args)),
  signOut: () => loadApi().then((api) => api.signOut()),
  onAuthChange(cb) {
    let active = true
    let unsubscribe: (() => void) | undefined
    void loadApi().then((api) => {
      if (active) unsubscribe = api.onAuthChange(cb)
    }, () => { /* Session reads surface adapter load errors. */ })
    return () => {
      active = false
      unsubscribe?.()
    }
  },
  listEvents: () => loadApi().then((api) => api.listEvents()),
  getEvent: (id) => loadApi().then((api) => api.getEvent(id)),
  listQuotes: (id) => loadApi().then((api) => api.listQuotes(id)),
  listExpenses: (id) => loadApi().then((api) => api.listExpenses(id)),
  createEvent: (...args) => loadApi().then((api) => api.createEvent(...args)),
  updateEvent: (...args) => loadApi().then((api) => api.updateEvent(...args)),
  deleteEvent: (id) => loadApi().then((api) => api.deleteEvent(id)),
  createQuote: (...args) => loadApi().then((api) => api.createQuote(...args)),
  updateQuote: (...args) => loadApi().then((api) => api.updateQuote(...args)),
  deleteQuote: (id) => loadApi().then((api) => api.deleteQuote(id)),
  toggleQuoteSelection: (id) => loadApi().then((api) => api.toggleQuoteSelection(id)),
  createExpense: (...args) => loadApi().then((api) => api.createExpense(...args)),
  updateExpense: (...args) => loadApi().then((api) => api.updateExpense(...args)),
  deleteExpense: (id) => loadApi().then((api) => api.deleteExpense(id)),
  downloadReceipt: (path) => loadApi().then((api) => api.downloadReceipt(path)),
  cleanupReceipts: () => loadApi().then((api) => api.cleanupReceipts()),
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: unknown }).message)
  return 'Ocurrió un error inesperado'
}
