import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('the rendered tables, invoice and preferences use the selected language', async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
  })
  try {
    const { localize, languages } = await server.ssrLoadModule('/src/ledger.ts')
    const { demo, localizeDemo } = await server.ssrLoadModule('/src/demo.ts')
    const { ledger, periodRange } = await server.ssrLoadModule('/src/ledger.ts')
    const { Records } = await server.ssrLoadModule('/src/Records.tsx')
    const { Details } = await server.ssrLoadModule('/src/Details.tsx')
    const { PreferencesPanel } = await server.ssrLoadModule('/src/Preferences.tsx')
    const { StoreContext } = await server.ssrLoadModule('/src/app/hooks.ts')
    const { createFolio } = await server.ssrLoadModule('/src/app/store.ts')
    const { App } = await server.ssrLoadModule('/src/App.tsx')
    const { Editor } = await server.ssrLoadModule('/src/Forms.tsx')
    const { Dashboard } = await server.ssrLoadModule('/src/Dashboard.tsx')
    const today = '2026-12-23'
    const events = demo(today)
    for (const language of Object.keys(languages)) {
      const prefs = { language, zone: 'Asia/Tehran' }
      const ui = localize(language),
        { t } = ui
      const store = createFolio(
        { settings: () => ({ prefs, idle: 15 }), now: () => Date.parse(today) },
        ui,
      )
      const render = (child) =>
        renderToStaticMarkup(createElement(StoreContext.Provider, { value: store }, child))
      const l = ledger(localizeDemo(events, t), today, ui)
      const welcome = render(createElement(App))
      assert.ok(welcome.includes(t('Welcome')) && !welcome.includes('North Studio'))
      const euro = {
        ...l.transactions.find((e) => e.kind === 'revenue'),
        currency: 'EUR',
        id: 'euro',
      }
      const multi = ledger([...events, euro], today, ui)
      const overview = render(createElement(Dashboard, { l: multi }))
      assert.ok(overview.includes(t('All currencies')) && overview.includes('EUR'))
      const edit = render(
        createElement(Editor, { l: multi, id: '', kind: 'revenue', original: euro }),
      )
      assert.ok(edit.includes('aria-label="' + t('Amount') + ' (EUR)"'))
      assert.ok(edit.includes(t('Save changes')))
      const data = periodRange('All time', l.transactions, today, ui)
      for (const [page, heading] of [
        ['Overview', 'Description'],
        ['Transactions', 'Amount'],
        ['Invoices', 'Due date'],
        ['Customers', 'Received'],
      ]) {
        const table = render(createElement(Records, { page, l, data }))
        assert.ok(table.includes('>' + t(heading) + '</th>'), language + ' ' + page)
      }
      const profile = render(createElement(Details, { l, action: 'profile', id: l.customers[0].id }))
      assert.ok(profile.includes(t('Edit customer')), language)
      const invoice = render(createElement(Details, { l, action: 'view', id: l.invoices[0].id }))
      assert.ok(invoice.includes(t('Bill to')), language)
      assert.ok(invoice.includes(t('Balance due')), language)
      const settings = render(createElement(PreferencesPanel, { prefs }))
      assert.ok(settings.includes(t('Time zone')), language)
      assert.ok(settings.includes('Asia/Tehran'), language)
    }
  } finally {
    await server.close()
  }
})
