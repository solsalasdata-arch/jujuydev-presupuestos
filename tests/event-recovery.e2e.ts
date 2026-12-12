import { expect, test } from '@playwright/test'

for (const view of [
  { name: 'public report', path: '/evento/regression-event' },
  { name: 'organizer report', path: '/organizador/evento/regression-event?tab=gastos' },
]) {
  test(`${view.name} retries a failed load without showing an empty report`, async ({ page }) => {
    await page.addInitScript((isOrganizer) => {
      const key = 'jujuydev-presupuestos:v1'
      localStorage.setItem(key, JSON.stringify({
        events: [{
          id: 'regression-event', name: 'Rendición recuperada', is_public: true,
          currency: 'ARS', sponsor_budget: 500,
        }],
        quotes: [], expenses: [],
      }))
      if (isOrganizer) sessionStorage.setItem('jujuydev-presupuestos:organizer', '1')

      const read = Storage.prototype.getItem
      let fail = true
      Storage.prototype.getItem = function (name) {
        if (fail && this === localStorage && name === key) {
          fail = false
          throw new Error('Lectura interrumpida')
        }
        return read.call(this, name)
      }
    }, view.name === 'organizer report')

    await page.goto(view.path)
    await expect(page.getByRole('alert')).toHaveText('Lectura interrumpida')
    await expect(page.getByRole('heading', { name: 'Rendición recuperada' })).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Evento no encontrado' })).toBeHidden()
    await page.getByRole('button', { name: 'Reintentar' }).click({ timeout: 2000 })
    await expect(page.getByRole('heading', { name: 'Rendición recuperada' })).toBeVisible()
    await expect(page.getByRole('alert')).toBeHidden()
    if (view.name === 'organizer report') {
      await expect(page.getByRole('tab', { name: 'Gastos', selected: true })).toBeVisible()
    }
  })
}

test('ignores a report response that arrives after navigating to another event', async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'jujuydev-presupuestos:v1'
    const events = [
      { id: 'slow', name: 'Rendición anterior', is_public: true, currency: 'ARS', sponsor_budget: 100 },
      { id: 'current', name: 'Rendición actual', is_public: true, currency: 'ARS', sponsor_budget: 500 },
    ]
    localStorage.setItem(key, JSON.stringify({ events, quotes: [], expenses: [] }))

    const pending: (() => void)[] = []
    const schedule = window.setTimeout
    window.setTimeout = (callback, delay, ...args) => {
      if (location.pathname === '/evento/slow' && delay === 60 && typeof callback === 'function') {
        pending.push(() => callback(...args))
        if (pending.length === 3) document.documentElement.dataset.slowReads = 'pending'
        return 0
      }
      return schedule(callback, delay, ...args)
    }
    document.addEventListener('release-slow-event', () => pending.splice(0).forEach((resolve) => resolve()))
  })

  await page.goto('/evento/slow')
  await expect(page.locator('html')).toHaveAttribute('data-slow-reads', 'pending')
  await expect(page.getByRole('status')).toHaveText('Cargando…')
  await expect(page.getByRole('contentinfo')).not.toBeInViewport()
  await page.evaluate(() => {
    history.pushState(null, '', '/evento/current')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByRole('heading', { name: 'Rendición actual' })).toBeVisible()
  await page.evaluate(async () => {
    document.dispatchEvent(new Event('release-slow-event'))
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  })
  await expect(page.getByRole('heading', { name: 'Rendición actual' })).toBeVisible()
  await expect(page.getByText('Rendición anterior', { exact: true })).toBeHidden()
  await expect(page).toHaveTitle(/Rendición actual/)
})

test('a save completed after navigation cannot reload the previous organizer report', async ({ page }) => {
  await page.addInitScript(() => {
    const events = [
      { id: 'old', name: 'Evento anterior', is_public: false, currency: 'ARS', sponsor_budget: 100 },
      { id: 'new', name: 'Evento actual', is_public: false, currency: 'ARS', sponsor_budget: 500 },
    ]
    const expenses = [{
      id: 'expense', event_id: 'old', supplier: 'Proveedor de prueba', description: null,
      expense_date: '2026-12-12', category: 'otros', amount: 25, receipt_path: null, quote_id: null,
    }]
    localStorage.setItem('jujuydev-presupuestos:v1', JSON.stringify({ events, quotes: [], expenses }))
    sessionStorage.setItem('jujuydev-presupuestos:organizer', '1')

    const schedule = window.setTimeout
    window.setTimeout = (callback, delay, ...args) => {
      if (document.documentElement.dataset.holdSave === 'true' && delay === 60 && typeof callback === 'function') {
        document.documentElement.dataset.holdSave = 'pending'
        document.addEventListener('release-save', () => {
          document.documentElement.dataset.holdSave = 'released'
          callback(...args)
        }, { once: true })
        return 0
      }
      if (document.documentElement.dataset.holdSave === 'released' && delay === 60) {
        return schedule(callback, 0, ...args)
      }
      return schedule(callback, delay, ...args)
    }
  })

  await page.goto('/organizador/evento/old?tab=gastos')
  await page.getByRole('button', { name: 'Editar gasto de Proveedor de prueba' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar gasto' })
  await dialog.getByLabel('Descripción').fill('Guardado en el evento anterior')
  await page.locator('html').evaluate((node) => { node.dataset.holdSave = 'true' })
  await dialog.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-hold-save', 'pending')

  await page.evaluate(() => {
    history.pushState(null, '', '/organizador/evento/new')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.getByRole('heading', { name: 'Evento actual' })).toBeVisible()
  await page.evaluate(async () => {
    document.dispatchEvent(new Event('release-save'))
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  })
  await expect(page.getByRole('heading', { name: 'Evento actual' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Evento anterior' })).toBeHidden()
})

test('a private report response is ignored after signing out', async ({ page }) => {
  await page.addInitScript(() => {
    const events = [
      { id: 'published', name: 'Evento público', is_public: true, currency: 'ARS', sponsor_budget: 500 },
      { id: 'private', name: 'Evento confidencial', is_public: false, currency: 'ARS', sponsor_budget: 100 },
    ]
    localStorage.setItem('jujuydev-presupuestos:v1', JSON.stringify({ events, quotes: [], expenses: [] }))
    const sessionKey = 'jujuydev-presupuestos:organizer'
    sessionStorage.setItem(sessionKey, '1')

    const pending: (() => void)[] = []
    const schedule = window.setTimeout
    window.setTimeout = (callback, delay, ...args) => {
      if (location.pathname === '/evento/private' && sessionStorage.getItem(sessionKey) && delay === 60 && typeof callback === 'function') {
        pending.push(() => callback(...args))
        if (pending.length === 3) document.documentElement.dataset.privateReads = 'pending'
        return 0
      }
      return schedule(callback, delay, ...args)
    }
    document.addEventListener('release-private-event', () => pending.splice(0).forEach((resolve) => resolve()))
  })

  await page.goto('/evento/published')
  const signOut = page.getByRole('button', { name: 'Cerrar sesión' })
  await expect(signOut).toBeVisible()
  await page.evaluate(() => {
    history.pushState(null, '', '/evento/private')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page.locator('html')).toHaveAttribute('data-private-reads', 'pending')
  await signOut.click()
  await expect(page.getByRole('heading', { name: 'Evento no encontrado' })).toBeVisible()
  await page.evaluate(async () => {
    document.dispatchEvent(new Event('release-private-event'))
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  })
  await expect(page.getByRole('heading', { name: 'Evento no encontrado' })).toBeVisible()
  await expect(page.getByText('Evento confidencial', { exact: true })).toBeHidden()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
})
