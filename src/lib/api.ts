import { localApi } from './localApi'
import { isSupabaseConfigured } from './supabase'
import { supabaseApi } from './supabaseApi'
import type { EventInput, EventItem, Expense, ExpenseInput, Quote, QuoteInput, ReceiptChange } from './types'

export interface Session {
  email: string | null
  isOrganizer: boolean
}

export interface Api {
  mode: 'supabase' | 'demo'
  // Auth
  getSession(): Promise<Session | null>
  signIn(email: string, password: string): Promise<Session>
  signOut(): Promise<void>
  onAuthChange(cb: () => void): () => void
  // Eventos
  listEvents(): Promise<EventItem[]>
  getEvent(id: string): Promise<EventItem | null>
  createEvent(input: EventInput): Promise<EventItem>
  updateEvent(id: string, patch: Partial<EventInput>): Promise<EventItem>
  deleteEvent(id: string): Promise<void>
  // Cotizaciones
  listQuotes(eventId: string): Promise<Quote[]>
  createQuote(input: QuoteInput): Promise<Quote>
  updateQuote(id: string, patch: Partial<QuoteInput>): Promise<Quote>
  deleteQuote(id: string): Promise<void>
  toggleQuoteSelection(id: string): Promise<void>
  // Gastos
  listExpenses(eventId: string): Promise<Expense[]>
  createExpense(input: ExpenseInput, receipt?: ReceiptChange): Promise<Expense>
  updateExpense(id: string, patch: Partial<ExpenseInput>, receipt?: ReceiptChange): Promise<Expense>
  deleteExpense(id: string): Promise<void>
  receiptUrl(path: string): string
}

export const api: Api = isSupabaseConfigured ? supabaseApi : localApi

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: unknown }).message)
  return 'Ocurrió un error inesperado'
}
