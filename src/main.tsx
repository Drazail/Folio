import { createRoot } from 'react-dom/client'
import './style.css'
import './workspace.css'
import { App } from './App'
import { StoreContext } from './app/hooks.ts'
import { restoreFolio } from './app/store.ts'
import { browserRuntime } from './app/runtime.ts'
import { attachBrowser } from './app/lifecycle.ts'

if (import.meta.env.MODE !== 'pages') void import('@fontsource-variable/inter/index.css')
const store = await restoreFolio(browserRuntime())
const detach = attachBrowser(store)
const root = createRoot(document.getElementById('root')!)
root.render(
  <StoreContext.Provider value={store}>
    <App />
  </StoreContext.Provider>,
)
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    detach()
    root.unmount()
  })
