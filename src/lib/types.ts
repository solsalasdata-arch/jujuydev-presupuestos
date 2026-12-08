export type Category = 'coffee_break' | 'almuerzo' | 'logistica' | 'premios' | 'merch' | 'otros'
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
  /** Monto planificado por rubro (opcional). */
  category_budgets: Partial<Record<Category, number>>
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
  /** null = presupuesto pedido, todavía sin respuesta del proveedor. */
  amount: number | null
  /** WhatsApp, teléfono, email o perfil donde se pidió el presupuesto. */
  contact: string | null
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

export type EventInput = Omit<EventItem, 'id' | 'created_at'>
export type QuoteInput = Omit<Quote, 'id' | 'created_at' | 'is_selected'>
export type ExpenseInput = Omit<Expense, 'id' | 'created_at' | 'receipt_path'>

export interface ReceiptChange {
  /** Nuevo archivo a subir. */
  file?: File | null
  /** true para borrar la boleta existente sin reemplazarla. */
  remove?: boolean
}
