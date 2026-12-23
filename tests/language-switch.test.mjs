import { test } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import { createServer } from 'vite'

test('live language and time zone changes survive activity tracking and a reload', async (test) => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
  })
  test.after(() => server.close())
  const { window } = new JSDOM('<div id="root"></div>', { url: 'https://folio.example/' })
  const { document, localStorage } = window
  Object.assign(globalThis, { window, document, localStorage, IS_REACT_ACT_ENVIRONMENT: true })
  const { createRoot } = await import('react-dom/client')
  const { App } = await server.ssrLoadModule('/src/App.tsx')
  const { StoreContext } = await server.ssrLoadModule('/src/app/hooks.ts')
  const { browserRuntime } = await server.ssrLoadModule('/src/app/runtime.ts')
  const { attachBrowser } = await server.ssrLoadModule('/src/app/lifecycle.ts')
  const { restoreFolio } = await server.ssrLoadModule('/src/app/store.ts')
  let clock = Date.parse('2026-12-23T11:30:00Z')
  const io = { ...browserRuntime(), now: () => clock }
  io.remember({ language: 'en', zone: 'UTC' })
  const store = await restoreFolio(io)
  const detach = attachBrowser(store)
  const root = createRoot(document.querySelector('#root'))
  test.after(async () => {
    detach()
    await act(() => root.unmount())
    window.close()
  })
  await act(() =>
    root.render(createElement(StoreContext.Provider, { value: store }, createElement(App))),
  )
  const click = async (selector, lazyModule) => {
    await act(async () => {
      document.querySelector(selector).click()
      if (lazyModule) await server.ssrLoadModule(lazyModule)
    })
  }
  const select = async (index, value) => {
    const field = document.querySelectorAll('[role="dialog"] select')[index]
    clock += 100
    field.value = value
    // A browser can run React's pending updates between input and change.
    for (const type of ['input', 'change']) {
      await act(async () => {
        field.dispatchEvent(new window.Event(type, { bubbles: true }))
        if (index === 0) await io.loadLocale(value)
      })
    }
    assert.equal(field.value, value)
  }

  await click('.welcome-top button', '/src/Dialog.tsx')
  await select(0, 'fa')
  assert.equal(document.documentElement.dir, 'rtl')
  assert.equal(document.documentElement.lang, 'fa-IR')
  assert.equal(document.querySelector('h1').textContent, 'دفتر حسابتان را باز کنید')
  const utcPreview = document.querySelector('.preference-fields .hint').textContent
  await select(1, 'Asia/Tehran')
  assert.notEqual(document.querySelector('.preference-fields .hint').textContent, utcPreview)
  await click('.preference-fields .main')
  assert.deepEqual((await restoreFolio(io)).getState().prefs, { language: 'fa', zone: 'Asia/Tehran' })

  await click('.demo-link', '/src/Dashboard.tsx')
  assert.equal(document.querySelector('h1').textContent, 'نمای کلی')
  await click('.language-switch')
  const fields = document.querySelectorAll('.preference-fields select')
  assert.deepEqual(
    Array.from(fields, (field) => field.value),
    ['fa', 'Asia/Tehran'],
  )
  await select(0, 'es')
  assert.equal(fields[1].value, 'Asia/Tehran')
  await select(1, 'Europe/Madrid')
  assert.equal(fields[0].value, 'es')
  await click('.preference-fields .main')
  assert.equal(document.documentElement.dir, 'ltr')
  assert.equal(document.documentElement.lang, 'es-ES')
  assert.equal(document.querySelector('h1').textContent, 'Resumen')
  assert.deepEqual((await restoreFolio(io)).getState().prefs, { language: 'es', zone: 'Europe/Madrid' })
})
