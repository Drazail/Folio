import {
  createLocale,
  english,
  preferences,
  type Language,
  type Messages,
  type Preferences,
} from '../domain/locale.ts'
import { timeout } from '../domain/session.ts'
import { demo } from '../demo.ts'
import type { Entry } from '../domain/entries.ts'
import { authorize, pickSheet, prepareGoogle } from '../google.ts'
import { createSheet, readSheet } from '../providers/google.ts'
import { connectGitHub } from '../providers/github.ts'
import { readBook, saveEntry } from '../providers/storage.ts'
import type { Translate } from '../domain/locale.ts'

const dictionaries = import.meta.glob<Messages>(['../locales/*.json', '!../locales/en.json'], {
  import: 'default',
})

async function loadLocale(language: Language) {
  if (language === 'en') return english
  const messages = await dictionaries[`../locales/${language}.json`]()
  return createLocale(language, messages)
}

function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}
function device() {
  return preferences(navigator.language, '', Intl.DateTimeFormat().resolvedOptions().timeZone)
}
function settings() {
  const saved = read('folio:preferences')
  const prefs =
    typeof saved?.language === 'string' && typeof saved.zone === 'string'
      ? preferences(saved.language, saved.zone, device().zone)
      : device()
  return { prefs, idle: timeout(read('folio:idle')) }
}
function persist(key: string, value: unknown) {
  try {
    if (value === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Preferences can be used for one session without storage. */
  }
}

async function google(business: Entry | undefined, t: Translate, signal: AbortSignal) {
  const token = await authorize()
  signal.throwIfAborted()
  const sheet = business ? await createSheet(token, business) : await pickSheet(token, t, signal)
  signal.throwIfAborted()
  const events = business ? [business] : await readSheet(sheet)
  return { events, connection: { ...sheet, provider: 'google' as const, bookId: events[0].id } }
}
export function browserRuntime() {
  return {
    now: Date.now,
    loadLocale,
    settings,
    device,
    remember: (p?: Preferences) => persist('folio:preferences', p),
    setIdle: (n: number) => persist('folio:idle', n),
    loadDemo: (today: string, reset: boolean): Entry[] =>
      reset ? demo(today) : (read('folio:practice-v2') ?? demo(today)),
    saveDemo: (events: Entry[]) =>
      localStorage.setItem('folio:practice-v2', JSON.stringify(events)),
    google,
    prepareGoogle,
    github: connectGitHub,
    readBook,
    saveEntry,
  }
}
export type Runtime = ReturnType<typeof browserRuntime>
