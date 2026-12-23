import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFolio, restoreFolio } from '../src/app/store.ts'
import { localize } from '../src/ledger.ts'
import { entry, today, ui } from './fixtures.mjs'
import { issue } from '../src/domain/locale.ts'
import { expired, lostAccess, timeout } from '../src/domain/session.ts'
import { UnconfirmedSave } from '../src/providers/github.ts'
import { readSheet } from '../src/providers/google.ts'

const business = entry('business', 'Private')
const events = [business]
const connection = { provider: 'github', token: 'secret', bookId: business.id }
const prefs = { language: 'en', zone: 'UTC' }
function harness(overrides = {}) {
  let now = Date.parse(today + 'T23:59:00Z')
  const local = []
  const io = {
    settings: () => ({ prefs, idle: 15 }),
    loadLocale: async (language) => localize(language),
    now: () => now,
    remember: (p) => local.push(p),
    setIdle: (n) => local.push(n),
    device: () => prefs,
    github: async () => ({ connection, events }),
    google: async () => ({ events, connection: { ...connection, provider: 'google' } }),
    prepareGoogle: async () => {},
    readBook: async () => events,
    loadDemo: () => [entry('business', 'Practice')],
    saveDemo: (rows) => local.push(rows),
    saveEntry: async (c, draft) => ({
      events: [business, draft],
      entry: draft,
      alreadySaved: false,
    }),
    ...overrides,
  }
  const store = createFolio(io, ui)
  return {
    get: store.getState,
    local,
    advance: (ms) => (now += ms),
    connect: () => store.getState().connectRepository('org/books', 'secret'),
  }
}

test('workspace starts closed and stores are isolated, sign out discards all sensitive UI state', async () => {
  const a = harness(),
    b = harness()
  assert.equal(a.get().events.length, 0)
  await a.get().sync()
  await a.connect()
  assert.equal(a.get().conn.token, 'secret')
  a.get().showMenu(true)
  a.get().go('Customers')
  a.get().open('revenue')
  a.get().filter('EUR')
  a.get().setPeriod('This month')
  assert.equal(a.get().page, 'Customers')
  assert.equal(b.get().page, 'Overview')
  assert.deepEqual(b.get().events, [])
  assert.deepEqual(a.local, [])
  a.get().lock(false)
  assert.equal(a.get().locked, false)
  assert.deepEqual(a.get().events, [])
  assert.equal(a.get().modal, undefined)
  assert.equal(a.get().conn, undefined)
  assert.ok(!JSON.stringify(a.get()).includes('secret'))
})
test('lock invalidates an outstanding connection, save and late refresh error', async () => {
  for (const op of ['github', 'saveEntry', 'readBook']) {
    const work = Promise.withResolvers()
    const a = harness({ [op]: () => work.promise })
    if (op !== 'github') await a.connect()
    const pending =
      op === 'github'
        ? a.connect()
        : op === 'saveEntry'
          ? a.get().save(entry('customer', 'A'))
          : a.get().sync(true)
    const signal = a.get().request.signal
    a.get().lock()
    assert.ok(signal.aborted)
    if (op === 'readBook') work.reject(issue('restricted'))
    else work.resolve({ events, connection, entry: business })
    await pending
    assert.equal(a.get().locked, true)
    assert.deepEqual(a.get().events, [])
    assert.equal(a.get().error, '')
    assert.equal(a.get().request, undefined)
  }
})
test('idle deadline handles active use, tab suspension, never and manual locks', async () => {
  assert.equal(timeout(-3), 15)
  for (const n of [5, 15, 30, 60]) assert.equal(timeout(n), n)
  assert.ok(expired(0, 900000, 15))
  const a = harness()
  await a.connect()
  a.advance(600000)
  a.get().activity(true)
  a.advance(600000)
  a.get().activity(false)
  assert.ok(a.get().conn)
  a.advance(300000)
  a.get().activity(true)
  assert.ok(a.get().locked)
  await a.connect()
  a.get().setIdle(0)
  a.advance(86400000)
  a.get().activity(false)
  assert.ok(a.get().conn)
  a.get().setIdle(5)
  a.get().open('workspace')
  a.advance(300000)
  a.get().activity(false)
  assert.ok(a.get().locked)
  assert.deepEqual(a.local, [0, 5])
})
test('refresh distinguishes network outages from revoked access and avoids background overwrites', async () => {
  assert.equal(lostAccess(new Error()), false)
  for (const code of [
    'privateRepo',
    'tokenError',
    'expired',
    'restricted',
    'repoAccess',
    'googleAuth',
    'replaced',
  ]) {
    assert.ok(lostAccess(issue(code)))
  }
  let fault
  const a = harness({
    readBook: async () => {
      if (fault) throw fault
      return events
    },
  })
  await a.connect()
  a.get().open('invoice')
  await a.get().sync(true)
  assert.ok(a.get().modal)
  await a.get().sync()
  assert.equal(a.get().modal, undefined)
  await a.get().sync(true)
  fault = new TypeError()
  await a.get().sync(true)
  assert.ok(a.get().conn)
  assert.equal(a.get().error, ui.t('network'))
  fault = issue('restricted')
  await a.get().sync(true)
  assert.equal(a.get().locked, true)
  assert.equal(a.get().conn, undefined)
  assert.equal(a.get().error, ui.t('restricted'))
})
test('local practice, preferences and the cloud use distinct persistence paths', async () => {
  const a = harness()
  await a.get().change({ language: 'fa', zone: 'Asia/Tehran' })
  assert.equal(a.get().today, '2026-12-24')
  await a.get().change()
  a.get().practice(true)
  const customer = entry('customer', 'Mary')
  await a.get().save(customer)
  const bill = entry('invoice', 'INV-1', {
    amount: 100,
    customer: customer.id,
    due: today,
    items: [{ description: 'Work', qty: 1, price: 100 }],
  })
  await a.get().save(bill)
  assert.equal(a.get().modal.id, bill.id)
  await a
    .get()
    .save(entry('payment', bill.name, { amount: 100, customer: customer.id, ref: bill.id }))
  assert.equal(a.get().modal.action, 'view')
  a.get().close()
  await a.get().save(entry('void', 'Bad', { ref: bill.id }))
  assert.equal(a.get().error, ui.t('voidError'))
  a.get().fail('')
  a.get().dismiss()
  const count = a.local.length
  await a.get().prepare()
  assert.equal(a.get().ready, true)
  await a.get().connect(business)
  assert.equal(a.get().modal.action, 'workspace')
  a.get().filter('EUR')
  await a.get().save(entry('expense', 'Travel', { currency: 'IRT', amount: 50 }))
  assert.equal(a.get().currency, 'IRT')
  assert.equal(a.local.length, count)
  a.get().lock()
  a.get().practice()
  assert.equal(a.get().events[0].name, 'Practice')
})
test('a slow translation cannot undo a newer choice or its time zone', async () => {
  const slow = Promise.withResolvers()
  const a = harness({ loadLocale: (lang) => (lang === 'fa' ? slow.promise : localize(lang)) })
  const first = a.get().change({ language: 'fa', zone: 'Asia/Tehran' })
  assert.equal(a.get().prefs.language, 'fa')
  const last = { language: 'es', zone: 'Europe/Madrid' }
  await a.get().change(last)
  slow.resolve(localize('fa'))
  await first
  assert.deepEqual(a.local, [last])
  assert.equal(a.get().ui.locale, 'es-ES')
  assert.deepEqual(a.get().prefs, last)
})

test('a missing translation keeps the app usable without overwriting saved settings', async () => {
  const missing = async () => {
    throw new TypeError('offline')
  }
  const saved = { language: 'fa', zone: 'Asia/Tehran' }
  const store = await restoreFolio({
    settings: () => ({ prefs: saved, idle: 15 }),
    now: Date.now,
    loadLocale: missing,
  })
  assert.deepEqual(store.getState().prefs, { language: 'en', zone: saved.zone })
  const a = harness({ loadLocale: missing })
  await a.get().change(saved)
  assert.equal(a.get().prefs.language, 'en')
  assert.equal(a.get().error, ui.t('network'))
  assert.deepEqual(a.local, [])
})

test('unconfirmed saves keep a retry ID and clear it on confirmation or lock', async () => {
  let count = 0
  const a = harness({
    saveEntry: async (c, draft, previous) => {
      count++
      if (count !== 2) throw new UnconfirmedSave()
      assert.equal(previous.id, draft.id)
      return { events, alreadySaved: true }
    },
  })
  await a.connect()
  const draft = entry('revenue', 'Private sale', { amount: 10 })
  await a.get().save(draft)
  assert.equal(a.get().pending, draft)
  await a.get().save(draft)
  assert.equal(a.get().pending, undefined)
  await a.get().save(draft)
  a.get().lock()
  assert.equal(a.get().pending, undefined)
})
test('provider and demo failures leave an empty workspace', async () => {
  const a = harness({
    loadDemo: () => {
      throw Error()
    },
    prepareGoogle: async () => {
      throw issue('googleLoad')
    },
    saveEntry: async () => {
      throw issue('expired')
    },
  })
  a.get().practice()
  assert.equal(a.get().error, ui.t('failed'))
  a.get().open('google')
  await a.get().prepare()
  assert.equal(a.get().error, ui.t('googleLoad'))
  await a.connect()
  await a.get().save(business)
  assert.equal(a.get().locked, true)
})
test('Drive permission checks reject broad sharing even on subsequent pages before fetching values', async (t) => {
  let type = 'anyone',
    canEdit = true
  const reads = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    reads.push(url)
    if (!url.includes('/permissions')) return Response.json({ capabilities: { canEdit } })
    if (!url.includes('pageToken='))
      return Response.json({ nextPageToken: 'next', permissions: [{ type: 'user' }] })
    return Response.json({ permissions: [{ type }] })
  })
  const c = { id: 'demo', token: 'fake' }
  for (type of ['anyone', 'domain', 'group', null])
    await assert.rejects(readSheet(c), { code: 'restricted' })
  canEdit = false
  await assert.rejects(readSheet(c), { code: 'googleAuth' })
  assert.ok(reads.every((url) => url.startsWith('https://www.googleapis.com/drive/v3/files/')))
})
