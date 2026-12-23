import type { FolioStore } from './store.ts'
import { configured } from '../google.ts'

// Browser effects live outside the view tree. No credentials or ledger data are persisted here.
export function attachBrowser(store: FolioStore) {
  const get = store.getState
  function language() {
    const { ui, prefs } = get()
    document.documentElement.lang = ui.locale
    document.documentElement.dir = ['fa', 'ar'].includes(prefs.language) ? 'rtl' : 'ltr'
    document.title = 'Folio · ' + ui.t('Bookkeeping')
  }
  language()
  let toast = 0,
    deadline = 0
  function schedule() {
    clearTimeout(deadline)
    const { last, idle, conn, modal } = get()
    if (idle && (conn || modal))
      deadline = window.setTimeout(
        () => get().activity(false),
        Math.max(0, last + idle * 60000 - Date.now()) + 10,
      )
  }
  const unsubscribe = store.subscribe((s, prev) => {
    if (s.ui !== prev.ui) language()
    if (s.notice !== prev.notice) {
      clearTimeout(toast)
      if (s.notice) toast = window.setTimeout(s.dismiss, 3200)
    }
    if (s.page !== prev.page || s.conn !== prev.conn) window.scrollTo(0, 0)
    if (s.modal !== prev.modal && s.modal?.action === 'google' && configured && !s.ready)
      void s.prepare()
    if (s.last !== prev.last || s.idle !== prev.idle || s.conn !== prev.conn || s.modal !== prev.modal)
      schedule()
  })
  function refresh() {
    get().activity(false)
    if (!document.hidden) void get().sync(true)
  }
  function activity() {
    get().activity(true)
  }
  function leave() {
    if (get().conn || get().modal) get().lock()
  }
  const inputs = ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart']
  for (const name of inputs) window.addEventListener(name, activity, true)
  const timer = setInterval(refresh, 30000)
  window.addEventListener('focus', refresh)
  window.addEventListener('pagehide', leave)
  document.addEventListener('visibilitychange', refresh)
  return () => {
    unsubscribe()
    for (const name of inputs) window.removeEventListener(name, activity, true)
    window.removeEventListener('focus', refresh)
    window.removeEventListener('pagehide', leave)
    document.removeEventListener('visibilitychange', refresh)
    clearInterval(timer)
    clearTimeout(toast)
    clearTimeout(deadline)
  }
}
