import { test } from 'node:test'
import assert from 'node:assert/strict'
import { entry, today, ledger, saveEntry, parseAmount, checkWrite, periodRange } from './fixtures.mjs'
import { decode, header, row, summarize } from '../src/ledger.ts'
import { createSheet, readSheet } from '../src/providers/google.ts'
import { readBook } from '../src/providers/storage.ts'
const business = entry('business', 'Studio', { currency: 'USD' })
const client = entry('customer', 'A. Example')
const bill = entry('invoice', 'INV-1', {
  amount: 160000,
  customer: client.id,
  due: today,
  items: [{ description: 'Design', qty: 2, price: 80000 }],
})
const payment = entry('payment', bill.name, { amount: 80000, customer: client.id, ref: bill.id })
const opening = [business, client, bill]
test('simultaneous void and payment remain visible until corrected', () => {
  const events = [...opening, entry('void', bill.name, { ref: bill.id }), payment]
  assert.equal(ledger(events).invoices[0].status, 'Review')
  assert.throws(() => checkWrite(events, payment))
  events.push(entry('void', payment.name, { ref: payment.id }))
  assert.equal(ledger(events).invoices.length, 0)
  const extra = { ...payment, amount: 81000, id: crypto.randomUUID() }
  assert.equal(ledger([...opening, payment, extra]).invoices[0].status, 'Overpaid')
})

test('cash basis only includes received money, including partial payments', () => {
  assert.equal(summarize(ledger(opening).transactions).earned, 0)
  assert.equal(ledger(opening).outstanding, 160000)
  const events = [
    ...opening,
    payment,
    entry('expense', 'Travel', { amount: 5000 }),
    entry('revenue', 'Direct', { amount: 1000 }),
  ]
  const l = ledger(events)
  assert.equal(l.outstanding, 80000)
  assert.equal(l.invoices[0].status, 'Partial')
  assert.equal(summarize(l.transactions).profit, 76000)
  const second = { ...payment, id: crypto.randomUUID() }
  checkWrite(events, second)
  assert.equal(ledger([...events, second]).invoices[0].status, 'Paid')
  assert.throws(() => checkWrite(events, { ...second, amount: 80001 }), /balance/)
  assert.throws(() => checkWrite(events, { ...bill, id: crypto.randomUUID() }), /unique/)
})
test('voiding payments restores the full balance and removes their revenue', () => {
  const events = [...opening, payment]
  const cancel = entry('void', bill.name, { ref: bill.id })
  assert.throws(() => checkWrite(events, cancel), /payments/)
  events.push(entry('void', payment.name, { ref: payment.id }))
  assert.equal(ledger(events).outstanding, 160000)
  assert.equal(ledger(events).transactions.length, 0)
  checkWrite(events, cancel)
  assert.equal(ledger([...events, cancel]).outstanding, 0)
})
test('integer money handling respects the selected currency', () => {
  assert.equal(parseAmount('10.01', 'USD'), 1001)
  assert.equal(parseAmount('10.1', 'USD'), 1010)
  assert.equal(parseAmount('10000', 'IRR'), 10000)
  assert.equal(parseAmount('1.001', 'KWD'), 1001)
  for (const amount of ['1.234', '-5', '0', '0.0', '', '10e6', '100000000000000000'])
    assert.throws(() => parseAmount(amount, 'USD'))
})
test('last month excludes current cash movements across year boundaries', () => {
  const date = '2026-11-30'
  const l = ledger([...opening, payment, entry('expense', 'Hosting', { amount: 3000, date })])
  assert.equal(periodRange('Last month', l.transactions).profit, -3000)
  assert.equal(periodRange('This month', l.transactions).profit, 80000)
  assert.equal(periodRange('Last 6 months', l.transactions).buckets.length, 6)
})
test('a repeated append is deduplicated while malformed or incompatible sheets are rejected', () => {
  const rows = [header, ...opening.map(row), row(payment), row(payment)]
  assert.deepEqual(decode(rows), [...opening, payment])
  assert.throws(() => decode([['Some other sheet']]))
  assert.throws(() => decode([...rows, row({ ...payment, amount: 10 })]))
  assert.throws(() => decode([header, row(business), row({ ...bill, amount: 1 })]))
})
test('two simulated editors create, append raw cells and read the same worksheet', async (t) => {
  let rows
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    if (path.startsWith('https://www.googleapis.com/drive/v3/files/test-sheet'))
      return Response.json(
        path.includes('/permissions')
          ? { permissions: [{ type: 'user' }] }
          : { capabilities: { canEdit: true } },
      )
    assert.ok(path.startsWith('https://sheets.googleapis.com/v4/spreadsheets'))
    const body = options.body && JSON.parse(options.body)
    if (path.endsWith('/spreadsheets')) {
      assert.equal(body.sheets[0].properties.title, 'Folio')
      rows = body.sheets[0].data[0].rowData.map((r) =>
        r.values.map((v) => v.userEnteredValue.stringValue),
      )
      return Response.json({ spreadsheetId: 'test-sheet' })
    }
    assert.match(path, /test-sheet\/values\/Folio!A:M/)
    if (options.method === 'POST') {
      assert.match(path, /:append\?valueInputOption=RAW/)
      assert.equal(options.headers.Authorization, 'Bearer editor-b')
      rows.push(...body.values)
      return Response.json({})
    }
    return Response.json({ values: rows })
  })
  const a = await createSheet('editor-a', business)
  const b = { ...a, token: 'editor-b', provider: 'google', bookId: business.id }
  const customer = entry('customer', '=untrusted input')
  await saveEntry(b, customer, null)
  assert.deepEqual(await readSheet(a), [business, customer])
  assert.deepEqual(await readBook(b), [business, customer])
})
test('an expired access token prompts reconnection', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }))
  await assert.rejects(readSheet({ id: 'sheet', token: 'expired' }), /Reconnect/)
})
