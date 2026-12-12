import type { Api, Session } from './api'
import { compressImage } from './image'
import { readAllPages } from './pagination'
import { validateReceipt } from './receiptValidation'
import { RECEIPTS_BUCKET, supabase } from './supabase'
import type { EventItem, Expense, PublicEvent, PublicExpense, PublicQuote, Quote } from './types'

function client() {
  if (!supabase) throw new Error('Supabase no está configurado')
  return supabase
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error?.message.includes('expenses_quote_matches_event_and_category')) {
    throw new Error('La cotización y el gasto vinculado deben pertenecer al mismo evento y categoría.')
  }
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const toEvent = <T extends PublicEvent>(r: T): T => ({ ...r, sponsor_budget: Number(r.sponsor_budget) })
const toQuote = <T extends PublicQuote>(r: T): T => ({ ...r, amount: Number(r.amount) })
const toExpense = <T extends PublicExpense>(r: T): T => ({ ...r, amount: Number(r.amount) })

async function currentSession(): Promise<Session | null> {
  const sb = client()
  const { data } = await sb.auth.getSession()
  if (!data.session) return null
  const { data: isOrg, error } = await sb.rpc('is_organizer')
  return { email: data.session.user.email ?? null, isOrganizer: !error && Boolean(isOrg) }
}

async function uploadReceipt(eventId: string, file: File): Promise<string> {
  const reason = validateReceipt(file)
  if (reason) throw new Error(reason)
  const prepared = await compressImage(file)
  const extension = prepared.name.match(/\.([a-z0-9]{1,10})$/i)?.[1].toLowerCase()
  const ext = extension ?? (prepared.type === 'application/pdf' ? 'pdf' : 'jpg')
  const path = `${eventId}/${crypto.randomUUID()}.${ext}`
  const sb = client()
  check(await sb.rpc('reserve_receipt_upload', { p_path: path }))
  const { error } = await sb.storage.from(RECEIPTS_BUCKET).upload(path, prepared, {
    contentType: prepared.type || undefined,
    cacheControl: '0',
    upsert: false,
  })
  if (error) throw new Error(`No se pudo subir la boleta: ${error.message}`)
  return path
}

async function drainReceiptCleanup() {
  const sb = client()
  for (;;) {
    const paths = check(await sb.rpc('claim_receipt_cleanup')) as string[]
    if (!paths.length) return
    check(await sb.storage.from(RECEIPTS_BUCKET).remove(paths))
    check(await sb.rpc('complete_receipt_cleanup', { p_paths: paths }))
  }
}

let activeCleanup: Promise<void> | undefined

function cleanupReceipts() {
  return activeCleanup ??= drainReceiptCleanup().finally(() => { activeCleanup = undefined })
}

function cleanAfterMutation() {
  void cleanupReceipts().catch(() => console.warn('Hay boletas pendientes de limpiar. Se volverá a intentar desde el panel.'))
}

export const supabaseApi: Api = {
  mode: 'supabase',
  public: {
    async listEvents() {
      const rows = await readAllPages<PublicEvent>((from, to) => client().from('published_events').select('*', { count: 'exact' })
        .order('start_date', { ascending: false, nullsFirst: false }).order('id').range(from, to))
      return rows.map(toEvent)
    },
    async getEvent(id) {
      const row = check(await client().from('published_events').select('*').eq('id', id).maybeSingle())
      return row ? toEvent(row as PublicEvent) : null
    },
    async listQuotes(eventId) {
      const rows = await readAllPages<PublicQuote>((from, to) => client().from('published_quotes').select('*', { count: 'exact' })
        .eq('event_id', eventId).order('category').order('amount').order('id').range(from, to))
      return rows.map(toQuote)
    },
    async listExpenses(eventId) {
      const rows = await readAllPages<PublicExpense>((from, to) => client().from('published_expenses').select('*', { count: 'exact' })
        .eq('event_id', eventId).order('expense_date', { ascending: false }).order('id').range(from, to))
      return rows.map(toExpense)
    },
  },

  getSession: currentSession,
  async signIn(email, password) {
    const { error } = await client().auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos' : error.message)
    const s = await currentSession()
    if (!s) throw new Error('No se pudo iniciar sesión')
    return s
  },
  async signOut() {
    await client().auth.signOut()
  },
  onAuthChange(cb) {
    let timer: ReturnType<typeof setTimeout> | undefined
    const { data } = client().auth.onAuthStateChange((event) => {
      if (event === 'INITIAL_SESSION') return
      clearTimeout(timer)
      // Supabase Auth emits from inside its session lock.
      timer = setTimeout(cb, 0)
    })
    return () => {
      clearTimeout(timer)
      data.subscription.unsubscribe()
    }
  },

  async listEvents() {
    const rows = await readAllPages<EventItem>((from, to) => client().from('events').select('*', { count: 'exact' })
      .order('start_date', { ascending: false, nullsFirst: false }).order('id').range(from, to))
    return rows.map(toEvent)
  },
  async getEvent(id) {
    const row = check(await client().from('events').select('*').eq('id', id).maybeSingle())
    return row ? toEvent(row as EventItem) : null
  },
  async createEvent(input) {
    return toEvent(check(await client().from('events').insert(input).select().single()) as EventItem)
  },
  async updateEvent(id, patch) {
    return toEvent(check(await client().from('events').update(patch).eq('id', id).select().single()) as EventItem)
  },
  async deleteEvent(id) {
    check(await client().from('events').delete().eq('id', id))
    cleanAfterMutation()
  },

  async listQuotes(eventId) {
    const rows = await readAllPages<Quote>((from, to) => client().from('quotes').select('*', { count: 'exact' })
      .eq('event_id', eventId).order('category').order('amount').order('id').range(from, to))
    return rows.map(toQuote)
  },
  async createQuote(input) {
    return toQuote(check(await client().from('quotes').insert(input).select().single()) as Quote)
  },
  async updateQuote(id, patch) {
    return toQuote(check(await client().from('quotes').update(patch).eq('id', id).select().single()) as Quote)
  },
  async deleteQuote(id) {
    check(await client().from('quotes').delete().eq('id', id))
  },
  async toggleQuoteSelection(id) {
    check(await client().rpc('toggle_quote_selection', { p_quote_id: id }))
  },

  async listExpenses(eventId) {
    const rows = await readAllPages<Expense>((from, to) => client().from('expenses').select('*', { count: 'exact' })
      .eq('event_id', eventId).order('expense_date', { ascending: false }).order('created_at', { ascending: false }).order('id').range(from, to))
    return rows.map(toExpense)
  },
  async createExpense(input, receipt) {
    const path = receipt?.file ? await uploadReceipt(input.event_id, receipt.file) : null
    return toExpense(check(await client().from('expenses').insert({ ...input, receipt_path: path }).select().single()) as Expense)
  },
  async updateExpense(id, patch, receipt) {
    const sb = client()
    const input: Partial<Expense> = { ...patch }
    if (receipt?.file) {
      const current = check(await sb.from('expenses').select('event_id').eq('id', id).single()) as Pick<Expense, 'event_id'>
      input.receipt_path = await uploadReceipt(patch.event_id ?? current.event_id, receipt.file)
    } else if (receipt?.remove) {
      input.receipt_path = null
    }
    const row = toExpense(check(await sb.from('expenses').update(input).eq('id', id).select().single()) as Expense)
    if (input.receipt_path !== undefined) cleanAfterMutation()
    return row
  },
  async deleteExpense(id) {
    check(await client().from('expenses').delete().eq('id', id))
    cleanAfterMutation()
  },
  async downloadReceipt(path) {
    const file = check(await client().storage.from(RECEIPTS_BUCKET).download(path))
    if (!file) throw new Error('No se encontró la boleta')
    return file
  },
  cleanupReceipts,
}
