import { localApi } from './localApi'
import { appConfig } from './runtimeConfig'
import { supabaseApi } from './supabaseApi'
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

export const api: Api = appConfig.mode === 'demo' ? localApi : supabaseApi

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: unknown }).message)
  return 'Ocurrió un error inesperado'
}
