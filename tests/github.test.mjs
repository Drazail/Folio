import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  connectGitHub,
  repositoryName,
  UnconfirmedSave,
  VersionConflict,
} from '../src/providers/github.ts'
import { readBook } from '../src/providers/storage.ts'
import { entry, today, ledger, saveEntry } from './fixtures.mjs'

const business = entry('business', 'دفتر فروش 📙', { currency: 'USD' })
const repo = 'team/our-books'
const url = 'https://api.github.com/repos/' + repo
const save = (conn, e, previous = null) => saveEntry(conn, e, previous)
function github(t) {
  const state = {
    meta: {
      id: 42,
      full_name: repo,
      private: true,
      visibility: 'private',
      default_branch: 'main',
      permissions: { push: true },
    },
    attempts: 0,
    commits: 0,
    calls: [],
    conflict: false,
    lost: false,
    large: false,
    content: null,
  }
  const missing = () => new Response(null, { status: 404 })
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    const token = init.headers.Authorization
    assert.ok(['Bearer token-a', 'Bearer token-b'].includes(token))
    assert.equal(init.redirect, 'error')
    assert.equal(init.cache, 'no-store')
    assert.equal(init.credentials, 'omit')
    assert.ok(!path.includes('token-') && !init.body?.includes('token-'))
    state.calls.push({ path, token, method: init.method })
    if (path === url) return Response.json(state.meta)
    const sha = String(state.commits).padStart(40, '0')
    const blob = { sha, encoding: 'base64', content: state.content }
    if (path === url + '/git/blobs/' + sha) return Response.json(blob)
    if (init.method === 'GET') {
      assert.equal(path, url + '/contents/folio.json?ref=main')
      if (!state.content) return missing()
      return Response.json({
        type: 'file',
        ...blob,
        ...(state.large ? { content: '', encoding: 'none', size: 1100000 } : {}),
      })
    }
    assert.equal(path, url + '/contents/folio.json')
    assert.equal(init.method, 'PUT')
    const write = JSON.parse(init.body)
    assert.equal(write.branch, 'main')
    assert.ok(!write.message.includes(business.name))
    state.attempts++
    if (state.conflict || (state.content ? write.sha !== sha : write.sha !== undefined))
      return new Response(null, { status: 409 })
    state.content = write.content
    state.commits++
    if (state.lost) throw new TypeError('response lost')
    return Response.json({ commit: {} })
  })
  return state
}
async function pair() {
  const a = await connectGitHub(repo, 'token-a', business)
  const b = await connectGitHub('https://github.com/' + repo, 'token-b')
  return [a.connection, b.connection]
}

test('only accepts github.com owner/repository names', () => {
  assert.equal(repositoryName(' https://github.com/example/Books.git/ '), 'example/Books')
  for (const path of [
    'owner/..',
    'owner/.',
    'user/repo?ref=x',
    'github.com/a/b',
    'https://example.org/x/y',
    'https://github.com/x/y/issues',
    'a/%2e%2e',
    'a/b#1',
    'a/b/c',
  ])
    assert.throws(() => repositoryName(path))
})

test('private repo setup is explicit, handles UTF-8 and never replaces a file', async (t) => {
  const remote = github(t)
  await assert.rejects(connectGitHub(repo, 'token-a'), /No folio/)
  assert.equal(remote.attempts, 0)
  const [a, b] = await pair()
  assert.deepEqual(await readBook(b), [business])
  await assert.rejects(connectGitHub(repo, 'token-a', business), /already contains/)
  assert.equal(remote.attempts, 1)
  const customer = entry('customer', 'نمونه', { notes: '👥\n東京' })
  await save(b, customer)
  assert.equal(remote.calls.at(-1).token, 'Bearer token-b')
  remote.large = true
  assert.deepEqual(await readBook(a), [business, customer])
  assert.match(remote.calls.at(-1).path, /git\/blobs/)
  assert.ok(!Buffer.from(remote.content, 'base64').toString().includes('token-'))
})

test('two simultaneous saves retry a stale file version and retain both entries', async (t) => {
  const remote = github(t)
  const [a, b] = await pair()
  const first = entry('expense', 'Travel', { amount: 2500 })
  const second = entry('revenue', 'Services', { amount: 7500 })
  await Promise.all([save(a, first), save(b, second)])
  assert.equal(remote.attempts, 4)
  assert.equal(remote.commits, 3)
  assert.deepEqual(await readBook(b), [business, first, second])
})

test('a concurrent payment is revalidated after a 409, preventing overpayment', async (t) => {
  const remote = github(t)
  const [a, b] = await pair()
  const c = entry('customer', 'Example')
  const invoice = entry('invoice', 'INV-1', {
    amount: 100,
    customer: c.id,
    due: today,
    items: [{ description: 'Item', qty: 1, price: 100 }],
  })
  await save(a, c)
  await save(a, invoice)
  const pay = () => entry('payment', invoice.name, { amount: 75, customer: c.id, ref: invoice.id })
  const results = await Promise.allSettled([save(a, pay()), save(b, pay())])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  assert.match(results.find((r) => r.status === 'rejected').reason.message, /balance/)
  assert.equal(ledger(await readBook(b)).outstanding, 25)
  assert.equal(remote.commits, 4)
})

test('a lost response followed by an unchanged retry does not duplicate revenue', async (t) => {
  const remote = github(t)
  const [a] = await pair()
  const e = entry('revenue', 'Sale', { amount: 7500 })
  remote.lost = true
  await assert.rejects(save(a, e), UnconfirmedSave)
  const result = await save(a, { ...e, id: crypto.randomUUID() }, e)
  assert.equal(result.alreadySaved, true)
  assert.deepEqual(result.events, [business, e])
  assert.equal(remote.attempts, 2)
})

test('bounded retries stop on persistent conflicts', async (t) => {
  const remote = github(t)
  const [a] = await pair()
  remote.conflict = true
  await assert.rejects(save(a, entry('customer', 'New')), VersionConflict)
  assert.equal(remote.attempts, 4)
  assert.equal(remote.commits, 1)
})

test('public and internal repositories are blocked before reading or writing books', async (t) => {
  const remote = github(t)
  for (const visibility of ['public', 'internal']) {
    remote.meta.visibility = visibility
    remote.meta.private = visibility === 'internal'
    await assert.rejects(connectGitHub(repo, 'token-a', business), /private/)
  }
  assert.deepEqual(
    remote.calls.map((c) => c.path),
    [url, url],
  )
})

test('visibility, branch, repository identity and ledger identity are checked on every save', async (t) => {
  const remote = github(t)
  const [a] = await pair()
  const original = remote.meta
  for (const changed of [
    { private: false },
    { id: 5 },
    { default_branch: 'new' },
    { permissions: { push: false } },
  ]) {
    remote.meta = { ...original, ...changed }
    await assert.rejects(save(a, entry('customer', 'New')))
  }
  remote.meta = original
  remote.content = Buffer.from(
    JSON.stringify({ version: 2, entries: [{ ...business, id: 'changed' }] }),
  ).toString('base64')
  await assert.rejects(save(a, entry('customer', 'New')), /replaced/)
  assert.equal(remote.attempts, 1)
})

test('corrupt or incompatible books are never silently reset or rewritten', async (t) => {
  const remote = github(t)
  const [a] = await pair()
  for (const entries of [
    [],
    [business, business],
    [business, entry('expense', 'Bad')],
    [business, entry('payment', 'Missing', { amount: 1 })],
  ]) {
    remote.content = Buffer.from(JSON.stringify({ version: 2, entries })).toString('base64')
    await assert.rejects(save(a, entry('customer', 'New')), /Invalid folio/)
  }
  remote.content = 'not valid base64'
  await assert.rejects(readBook(a), /Invalid folio/)
  assert.equal(remote.attempts, 1)
})
