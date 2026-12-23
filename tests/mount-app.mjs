import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import { createServer } from 'vite'

export async function mountApp(test) {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
  })
  test.after(() => server.close())
  const { window } = new JSDOM('<div id="root"></div>', { url: 'https://folio.example/' })
  const { document, localStorage } = window
  window.scrollTo = () => {}
  Object.assign(globalThis, {
    window,
    document,
    localStorage,
    FormData: window.FormData,
    IS_REACT_ACT_ENVIRONMENT: true,
  })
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
      const element = typeof selector === 'string' ? document.querySelector(selector) : selector
      element.click()
      if (lazyModule) await server.ssrLoadModule(lazyModule)
    })
  }
  return { window, document, store, io, restoreFolio, click, advance: (ms) => (clock += ms) }
}
