export type Category = 'coffee_break' | 'almuerzo' | 'logistica' | 'premios' | 'otros'
export type Currency = 'ARS' | 'USD' | 'USDC' | 'SOL'

export interface EventItem {
  id: string
  name: string
  description: string | null
  location: string | null
  start_date: string | null
  end_date: string | null
  sponsor_name: string | null
  sponsor_budget: number
  currency: Currency
  is_public: boolean
  created_at: string
}

export interface Quote {
  id: string
  event_id: string
  category: Category
  supplier: string
  item: string
  amount: number
  quoted_at: string
  notes: string | null
  is_selected: boolean
  created_at: string
}

export interface Expense {
  id: string
  event_id: string
  expense_date: string
  supplier: string
  category: Category
  description: string | null
  amount: number
  receipt_path: string | null
  quote_id: string | null
  created_at: string
}

export type PublicEvent = Pick<
  EventItem,
  'id' | 'name' | 'description' | 'location' | 'start_date' | 'end_date' | 'sponsor_name' | 'sponsor_budget' | 'currency' | 'is_public'
>
export type PublicQuote = Pick<Quote, 'id' | 'event_id' | 'category' | 'supplier' | 'item' | 'amount' | 'quoted_at' | 'is_selected'>
export type PublicExpense = Pick<Expense, 'id' | 'event_id' | 'expense_date' | 'supplier' | 'category' | 'description' | 'amount'>

export type EventInput = Omit<EventItem, 'id' | 'created_at'>
export type QuoteInput = Omit<Quote, 'id' | 'created_at' | 'is_selected'>
export type ExpenseInput = Omit<Expense, 'id' | 'created_at' | 'receipt_path'>

export interface ReceiptChange {
  /** Nuevo archivo a subir. */
  file?: File | null
  /** true para borrar la boleta existente sin reemplazarla. */
  remove?: boolean
}
