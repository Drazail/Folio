import { createStore } from 'zustand/vanilla'
import { day, english, explain, type Preferences, type Locale } from '../domain/locale.ts'
import { expired, lostAccess, timeout } from '../domain/session.ts'
import { checkWrite } from '../domain/ledger.ts'
import type { Entry } from '../domain/entries.ts'
import type { Period } from '../domain/reports.ts'
import type { Runtime } from './runtime.ts'
import type { Dialog, Page, Open } from './navigation.ts'
import type { Connection } from '../providers/storage.ts'
import { UnconfirmedSave } from '../providers/github.ts'

type State = {
  prefs: Preferences
  ui: Locale
  today: string
  idle: number
  last: number
  page: Page
  period: Period
  currency: string
  menu: boolean
  modal?: Dialog
  events: Entry[]
  conn?: Connection
  pending?: Entry
  locked: boolean
  busy: boolean
  request?: AbortController
  ready: boolean
  error: string
  notice: string
}
type Actions = {
  open: Open
  close: () => void
  go: (page: Page) => void
  showMenu: (show: boolean) => void
  filter: (currency: string) => void
  setPeriod: (period: Period) => void
  change: (p?: Preferences) => Promise<void>
  lock: (locked?: boolean) => void
  activity: (active: boolean) => void
  setIdle: (minutes: number) => void
  prepare: () => Promise<void>
  connect: (business?: Entry) => Promise<void>
  connectRepository: (repo: string, token: string, business?: Entry) => Promise<void>
  practice: (reset?: boolean) => void
  save: (entry: Entry) => Promise<void>
  sync: (background?: boolean) => Promise<void>
  fail: (message: string) => void
  dismiss: () => void
}
export type Folio = State & Actions
function cleared() {
  return {
    events: [] as Entry[],
    conn: undefined,
    request: undefined,
    modal: undefined,
    pending: undefined,
    menu: false,
    page: 'Overview' as const,
    period: 'Last 6 months' as const,
    currency: '',
    error: '',
    notice: '',
    busy: false,
    locked: false,
  }
}
export async function restoreFolio(io: Runtime) {
  const settings = io.settings()
  const ui = await io.loadLocale(settings.prefs.language).catch(() => english)
  return createFolio(io, ui, settings)
}

export function createFolio(io: Runtime, initial: Locale, settings = io.settings()) {
  const { idle } = settings
  const prefs = { ...settings.prefs, language: initial.language }
  const today = (p: Preferences) => day(new Date(io.now()), p.zone)
  return createStore<Folio>()((set, get) => {
    // Every completion belongs to one request. Lock, sign-out and superseding work invalidate it.
    async function run(
      task: (signal: AbortSignal, s: Folio) => Promise<Partial<State>>,
      background = false,
    ) {
      const s = get()
      if (s.busy || (background && (s.request || s.modal))) return
      s.request?.abort()
      const request = new AbortController()
      set({ request, busy: !background, error: '' })
      try {
        const patch = await task(request.signal, s)
        if (get().request === request) set({ ...patch, busy: false, request: undefined })
      } catch (e) {
        if (get().request !== request) return
        const error = explain(e, s.ui.t)
        if (s.conn && lostAccess(e)) get().lock()
        set({ error, busy: false, request: undefined })
      }
    }
    function connected(events: Entry[], conn: Connection, created: boolean) {
      return {
        ...cleared(),
        events,
        conn,
        last: io.now(),
        modal: created ? { action: 'workspace' as const, id: '' } : undefined,
        notice: get().ui.t(conn.provider === 'github' ? 'GitHub connected' : 'Sheet connected'),
      }
    }
    return {
      ...cleared(),
      prefs,
      ui: initial,
      idle,
      last: io.now(),
      today: today(prefs),
      ready: false,
      open: (action, id = '', edit) => set({ modal: { action, id, edit }, menu: false, error: '' }),
      close: () => set({ modal: undefined, menu: false, error: '' }),
      go: (page) => set({ page, menu: false }),
      showMenu: (menu) => set({ menu }),
      filter: (currency) => set({ currency }),
      setPeriod: (period) => set({ period }),
      fail: (error) => set({ error }),
      dismiss: () => set({ notice: '' }),
      change: async (choice) => {
        const prefs = choice ?? io.device()
        const current = get().ui
        set({ prefs, today: today(prefs) })
        if (prefs.language !== current.language) {
          try {
            const ui = await io.loadLocale(prefs.language)
            // A newer selection (including a time zone change) takes precedence.
            if (get().prefs !== prefs) return
            set({ ui })
          } catch {
            if (get().prefs === prefs)
              set({ prefs: { ...prefs, language: current.language }, error: current.t('network') })
            return
          }
        }
        io.remember(choice)
      },
      setIdle: (value) => {
        const idle = timeout(value)
        io.setIdle(idle)
        set({ idle, last: io.now() })
      },
      activity: (active) => {
        const s = get(),
          now = io.now()
        if (
          (s.conn ||
            s.modal?.action === 'github' ||
            s.modal?.action === 'google' ||
            s.modal?.action === 'business') &&
          expired(s.last, now, s.idle)
        ) {
          s.lock()
          return
        }
        if (active) set({ last: now })
        else set({ today: today(s.prefs) })
      },
      lock: (locked = true) => {
        get().request?.abort()
        set({ ...cleared(), locked })
      },
      practice: (reset = false) => {
        const s = get()
        try {
          const events = io.loadDemo(today(s.prefs), reset)
          if (reset) io.saveDemo(events)
          s.request?.abort()
          set({ ...cleared(), events, today: today(s.prefs) })
        } catch (e) {
          set({ error: explain(e, s.ui.t) })
        }
      },
      prepare: async () => {
        try {
          await io.prepareGoogle()
          set({ ready: true })
        } catch (e) {
          if (get().modal?.action === 'google') set({ error: explain(e, get().ui.t) })
        }
      },
      connect: (business) =>
        run(async (signal, s) => {
          const result = await io.google(business, s.ui.t, signal)
          return connected(result.events, result.connection, !!business)
        }),
      connectRepository: (repo, token, business) =>
        run(async (signal) => {
          const result = await io.github(repo, token, business, signal)
          return connected(result.events, result.connection, !!business)
        }),
      sync: async (background = false) => {
        if (!get().conn) return
        await run(async (_, s) => {
          const events = await io.readBook(s.conn!)
          return background
            ? { events }
            : { events, modal: undefined, pending: undefined, notice: s.ui.t('Up to date') }
        }, background)
      },
      save: (draft) =>
        run(async (signal, s) => {
          const { conn, events, ui, pending } = s
          const date = today(s.prefs)
          const { t } = ui
          let next: Entry[]
          if (conn) {
            try {
              const result = await io.saveEntry(conn, draft, pending ?? null, date, ui, signal)
              if (result.alreadySaved)
                return {
                  events: result.events,
                  modal: undefined,
                  pending: undefined,
                  notice: t('alreadySaved'),
                }
              next = result.events
              draft = result.entry
            } catch (e) {
              if (e instanceof UnconfirmedSave)
                return { pending: pending ?? draft, error: t('unconfirmed') }
              throw e
            }
          } else {
            checkWrite(events, draft, date, ui)
            next = [...events, draft]
            io.saveDemo(next)
          }
          const modal =
            draft.kind === 'invoice'
              ? { action: 'view' as const, id: draft.id }
              : draft.kind === 'payment'
                ? { action: 'view' as const, id: draft.ref }
                : undefined
          return {
            events: next,
            pending: undefined,
            modal,
            currency: s.currency && draft.currency ? draft.currency : s.currency,
            notice: modal
              ? ''
              : draft.kind === 'void'
                ? t('Entry voided')
                : t('saved', { name: events[0].name }),
          }
        }),
    }
  })
}
export type FolioStore = ReturnType<typeof createFolio>
