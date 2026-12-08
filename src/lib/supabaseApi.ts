import type { Api, Session } from './api'
import { compressImage } from './image'
import { RECEIPTS_BUCKET, supabase } from './supabase'
import type { EventItem, Expense, Quote, ReceiptChange } from './types'

function client() {
  if (!supabase) throw new Error('Supabase no está configurado')
  return supabase
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

const toEvent = (r: EventItem): EventItem => ({
  ...r,
  sponsor_budget: Number(r.sponsor_budget),
  category_budgets: Object.fromEntries(Object.entries(r.category_budgets ?? {}).map(([k, v]) => [k, Number(v)])),
})
const toQuote = (r: Quote): Quote => ({ ...r, amount: r.amount == null ? null : Number(r.amount), contact: r.contact ?? null })
const toExpense = (r: Expense): Expense => ({ ...r, amount: Number(r.amount) })

async function currentSession(): Promise<Session | null> {
  const sb = client()
  const { data } = await sb.auth.getSession()
  if (!data.session) return null
  const { data: isOrg, error } = await sb.rpc('is_organizer')
  return { email: data.session.user.email ?? null, isOrganizer: !error && Boolean(isOrg) }
}

async function uploadReceipt(eventId: string, file: File): Promise<string> {
  const prepared = await compressImage(file)
  const ext = (prepared.name.split('.').pop() || 'jpg').toLowerCase()
  const path = `${eventId}/${crypto.randomUUID()}.${ext}`
  const { error } = await client().storage.from(RECEIPTS_BUCKET).upload(path, prepared, {
    contentType: prepared.type || undefined,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw new Error(`No se pudo subir la boleta: ${error.message}`)
  return path
}

async function removeReceipt(path: string | null | undefined) {
  if (!path) return
  await client().storage.from(RECEIPTS_BUCKET).remove([path])
}

async function applyReceipt(eventId: string, previous: string | null, change?: ReceiptChange) {
  if (change?.file) return { next: await uploadReceipt(eventId, change.file), stale: previous }
  if (change?.remove) return { next: null, stale: previous }
  return { next: previous, stale: null }
}

export const supabaseApi: Api = {
  mode: 'supabase',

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
    const { data } = client().auth.onAuthStateChange(() => cb())
    return () => data.subscription.unsubscribe()
  },

  async listEvents() {
    const rows = check(await client().from('events').select('*').order('start_date', { ascending: false, nullsFirst: false }))
    return (rows as EventItem[]).map(toEvent)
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
    const sb = client()
    const { data: files } = await sb.storage.from(RECEIPTS_BUCKET).list(id, { limit: 1000 })
    check(await sb.from('events').delete().eq('id', id))
    if (files?.length) await sb.storage.from(RECEIPTS_BUCKET).remove(files.map((f) => `${id}/${f.name}`))
  },

  async listQuotes(eventId) {
    const rows = check(
      await client().from('quotes').select('*').eq('event_id', eventId).order('category').order('amount', { nullsFirst: false }),
    )
    return (rows as Quote[]).map(toQuote)
  },
  async createQuote(input) {
    return toQuote(check(await client().from('quotes').insert(input).select().single()) as Quote)
  },
  async updateQuote(id, patch) {
    // Una cotización sin precio no puede quedar elegida (el trigger de la base también lo asegura).
    const row = patch.amount === null ? { ...patch, is_selected: false } : patch
    return toQuote(check(await client().from('quotes').update(row).eq('id', id).select().single()) as Quote)
  },
  async deleteQuote(id) {
    check(await client().from('quotes').delete().eq('id', id))
  },
  async toggleQuoteSelection(id) {
    check(await client().rpc('toggle_quote_selection', { p_quote_id: id }))
  },

  async listExpenses(eventId) {
    const rows = check(
      await client()
        .from('expenses')
        .select('*')
        .eq('event_id', eventId)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false }),
    )
    return (rows as Expense[]).map(toExpense)
  },
  async createExpense(input, receipt) {
    const { next } = await applyReceipt(input.event_id, null, receipt)
    try {
      return toExpense(
        check(await client().from('expenses').insert({ ...input, receipt_path: next }).select().single()) as Expense,
      )
    } catch (err) {
      await removeReceipt(next)
      throw err
    }
  },
  async updateExpense(id, patch, receipt) {
    const sb = client()
    const current = check(await sb.from('expenses').select('event_id, receipt_path').eq('id', id).single()) as Pick<
      Expense,
      'event_id' | 'receipt_path'
    >
    const { next, stale } = await applyReceipt(current.event_id, current.receipt_path, receipt)
    const row = toExpense(
      check(await sb.from('expenses').update({ ...patch, receipt_path: next }).eq('id', id).select().single()) as Expense,
    )
    await removeReceipt(stale)
    return row
  },
  async deleteExpense(id) {
    const sb = client()
    const current = check(await sb.from('expenses').select('receipt_path').eq('id', id).single()) as Pick<
      Expense,
      'receipt_path'
    >
    check(await sb.from('expenses').delete().eq('id', id))
    await removeReceipt(current.receipt_path)
  },
  receiptUrl(path) {
    if (/^(https?:|data:)/.test(path)) return path
    return client().storage.from(RECEIPTS_BUCKET).getPublicUrl(path).data.publicUrl
  },
}
