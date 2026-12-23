import { buildEntry, totalsByCurrency } from '../src/ledger.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ui, today, entry, checkWrite } from './fixtures.mjs'
import {
  ledger,
  customerTotals,
  currencyView,
  localize,
  periodRange,
  groupExpenses,
  sum,
  summarize,
  scale,
  parseAmount,
  formatter,
  editableAmount,
  symbol,
  currencyName,
  currencyOrder,
  invoiceItems,
  validEntry,
  decode,
  header,
  row,
  decodeBook,
  explain,
  issue,
} from '../src/ledger.ts'

const business = entry('business', 'Folio')
const client = entry('customer', 'Lee')
const customer = client.id
const bill = entry('invoice', 'INV-101', {
  customer,
  amount: 12500,
  items: [{ description: 'Service', qty: 1, price: 12500 }],
  currency: 'EUR',
  due: today,
})
const payment = entry('payment', bill.name, { customer, currency: 'EUR', ref: bill.id, amount: 5000 })
const usd = entry('revenue', 'Consulting', { amount: 20000, customer })
const toman = entry('expense', 'Transport', { currency: 'IRT', amount: 150000, category: 'Travel' })
const base = [business, client, bill]
const full = [...base, payment, usd, toman]
const revise = (e, fields) => ({ ...e, ...fields, replaces: e.id, id: crypto.randomUUID() })
const books = (events) => ledger(events, today, ui)

test('mixed workspaces keep cash, P&L, invoices and customer balances in separate currencies', () => {
  const l = books(full)
  assert.deepEqual(l.codes, ['USD', 'IRT', 'EUR'])
  assert.deepEqual(l.recent, ['IRT', 'USD', 'EUR'])
  assert.deepEqual(customerTotals(l, customer), [
    { currency: 'USD', received: 20000, outstanding: 0, count: 1 },
    { currency: 'EUR', received: 5000, outstanding: 7500, count: 2 },
  ])
  assert.deepEqual(customerTotals(l, 'unknown'), [])
  for (const [currency, profit, due] of [
    ['USD', 20000, 0],
    ['EUR', 5000, 7500],
    ['IRT', -150000, 0],
  ]) {
    const view = currencyView(l, currency, ui)
    assert.equal(view.outstanding, due)
    assert.equal(periodRange('This year', view.transactions, today, ui).profit, profit)
  }
  assert.throws(() => sum(l.transactions))
  assert.throws(() => summarize(l.transactions))
  assert.equal(l.customer(customer), client)
  assert.equal(ui.percent(0.25), '25%')
  assert.equal(ui.categoryCode('Custom'), 'Custom')
})
test('customer revisions keep one identity across both storage formats and all currencies', () => {
  const first = revise(client, { name: 'Studio Lee', notes: 'hello@example.com' })
  const second = revise(first, { notes: 'New address' })
  checkWrite(full, first)
  checkWrite([...full, first], second)
  const events = [...full, first, second]
  const before = books(full)
  for (const restored of [
    decode([header, ...events.map(row)]),
    decodeBook(JSON.parse(JSON.stringify({ version: 2, entries: events }))),
  ]) {
    const l = books(restored)
    assert.equal(l.customers.length, 1)
    assert.equal(l.customers[0].id, customer)
    assert.equal(l.customer(customer).name, 'Studio Lee')
    assert.equal(l.customer(customer).notes, 'New address')
    assert.equal(l.customerVersion(customer).id, second.id)
    assert.equal(l.editTarget(first.id), undefined)
    assert.deepEqual(l.invoices, before.invoices)
    assert.deepEqual(l.transactions, before.transactions)
    assert.deepEqual(customerTotals(l, customer), customerTotals(before, customer))
    checkWrite(restored, { ...payment, id: 'balance', amount: 7500 })
    checkWrite(restored, { ...bill, id: 'new', name: 'INV-102' })
  }
  assert.equal(client.name, 'Lee')
  assert.equal(first.notes, 'hello@example.com')
})

test('only the first concurrent customer change and its descendants apply', () => {
  const first = revise(client, { name: 'First' })
  const racing = revise(client, { name: 'Second' })
  const orphan = revise(racing, { name: 'Wrong branch' })
  const next = revise(first, { name: 'Latest' })
  const saved = [...full, first]
  assert.throws(() => checkWrite(saved, racing), { code: 'versionConflict' })
  const events = [...saved, racing, orphan]
  checkWrite(events, next)
  const l = books([...events, next])
  assert.deepEqual(l.collisions, [racing, orphan])
  assert.deepEqual(l.customers.map((c) => c.name), ['Latest'])
  assert.equal(l.customer(customer).name, 'Latest')
  assert.throws(() => checkWrite([...saved, racing], orphan), { code: 'versionConflict' })
})

test('rejects broken customer links, financial fields, voids and blank names', () => {
  const edit = revise(client, { name: 'Updated' })
  const events = [...full, edit]
  for (const bad of [
    revise(edit, { name: '   ' }),
    revise(edit, { amount: 123 }),
    revise(edit, { customer }),
    entry('customer', 'Missing', { replaces: 'missing' }),
    entry('customer', 'Wrong type', { replaces: bill.id }),
    entry('void', 'Invalid', { ref: edit.id }),
    entry('void', 'Invalid', { ref: customer }),
    { ...usd, id: 'bad', customer: edit.id },
  ]) {
    assert.throws(() => checkWrite(events, bad))
    assert.throws(() => decodeBook({ version: 2, entries: [...events, bad] }))
    assert.throws(() => decode([header, ...events.map(row), row(bad)]))
  }
})

test('currency search handles recent codes, translated names, symbols and integer tomans', () => {
  const fa = localize('fa')
  assert.deepEqual(currencyOrder(['IRT', 'EUR', 'EUR'], '', ui).slice(0, 2), ['IRT', 'EUR'])
  assert.ok(currencyOrder([], '€', ui).includes('EUR'))
  assert.ok(currencyOrder([], ' yen ', ui).includes('JPY'))
  assert.ok(currencyOrder([], 'تومان', fa).includes('IRT'))
  assert.equal(currencyName('IRT', fa), 'تومان')
  assert.equal(symbol('USD', ui), '$')
  assert.equal(symbol('IRT', fa), 'تومان')
  assert.throws(() => scale('XYZ'))
  assert.equal(scale('IRT'), 1)
  assert.equal(formatter('IRT', fa)(1200), '۱٬۲۰۰ تومان')
  assert.throws(() => parseAmount('۰٫۵', 'IRT', fa))
  for (const code of ['IRT', 'EUR', 'KWD', 'JPY']) {
    const amount = editableAmount(12345, code, fa)
    assert.equal(parseAmount(amount, code, fa), 12345)
  }
})
test('invoice lines are priced in one currency and quantities must be safe positive integers', () => {
  const line = { description: ' Design ', qty: '۲', price: '۵۰۰' }
  const items = invoiceItems([line], 'IRT', localize('fa'))
  assert.deepEqual(items, [{ description: 'Design', qty: 2, price: 500 }])
  assert.equal(invoiceItems([line], 'KWD', ui)[0].price, 500000)
  for (const changes of [
    { description: ' ' },
    { qty: '2.1' },
    { qty: '0' },
    { qty: '9007199254740991' },
    { price: '-1' },
  ]) {
    assert.throws(() => invoiceItems([{ ...line, ...changes }], 'EUR', ui))
  }
  assert.throws(() => invoiceItems([], 'EUR', ui))
})
test('editing preserves the original, replaces a version just once and flags racing revisions', () => {
  const edit = revise(usd, { currency: 'IRT', amount: 200 })
  checkWrite(full, edit)
  const saved = [...full, edit]
  assert.equal(
    books(saved).transactions.some((e) => e.id === usd.id),
    false,
  )
  assert.equal(usd.currency, 'USD')
  const later = revise(usd, { currency: 'JPY' })
  assert.throws(() => checkWrite(saved, later), { code: 'editError' })
  const racing = books([...saved, later])
  assert.deepEqual(racing.collisions, [later])
  assert.equal(racing.transactions.length, 3)
  const next = revise(edit, { amount: 400 })
  checkWrite(saved, next)
  assert.equal(books([...saved, next]).transactions[0].amount, 400)
  const cancel = entry('void', next.name, { ref: next.id })
  assert.ok(!books([...saved, next, cancel]).transactions.some((e) => e.name === usd.name))
  assert.throws(() => checkWrite(full, revise(usd, { kind: 'expense' })))
})
test('invoice edits and payment revisions enforce currency, references and unpaid balances', () => {
  const change = revise(bill, { currency: 'USD' })
  checkWrite(base, change)
  const changed = [...base, change]
  assert.equal(books(changed).invoices.length, 1)
  assert.throws(() => checkWrite(changed, payment))
  assert.throws(() => checkWrite(base, { ...payment, currency: 'USD' }))
  assert.throws(() => checkWrite(full, change))
  const settle = revise(payment, { amount: 12500 })
  checkWrite(full, settle)
  assert.equal(books([...full, settle]).invoices[0].status, 'Paid')
  assert.throws(() => checkWrite(full, { ...settle, amount: 12501 }))
  assert.throws(() => checkWrite(full, { ...settle, ref: 'other' }))
  assert.throws(() => checkWrite(full, { ...settle, currency: 'USD' }))
  assert.throws(() => checkWrite(full, revise(usd, { customer: 'gone' })))
  assert.throws(() => checkWrite(full, revise(usd, { currency: 'ZZZ' })))
  assert.throws(() => checkWrite(full, usd))
})
test('both formats require explicit currency and consistent references, including revisions', () => {
  const edited = [
    ...full,
    revise(payment, { amount: 6000 }),
    revise(usd, { currency: 'JPY' }),
    entry('void', toman.name, { ref: toman.id }),
  ]
  assert.deepEqual(decode([header, [], ...edited.map(row)]), edited)
  assert.deepEqual(decodeBook({ version: 2, entries: edited }), edited)
  assert.throws(() => decodeBook({ version: 1, entries: edited }))
  for (const bad of [
    { ...usd, currency: undefined },
    { ...bill, date: '2026-02-30' },
    null,
    {},
    { ...bill, items: [null] },
  ])
    assert.equal(validEntry(bad), false)
  for (const bad of [
    { ...payment, currency: 'IRT' },
    revise(payment, { ref: 'other' }),
    { ...usd, customer: 'missing' },
    entry('void', 'Invalid', { ref: client.id }),
  ]) {
    assert.throws(() => decodeBook({ version: 2, entries: [...base, bad] }))
    assert.throws(() => decode([header, ...base.map(row), row(bad)]))
  }
  assert.throws(() => decode([header]))
  assert.equal(explain(issue('rowError', { row: 9 }), ui.t), ui.t('rowError', { row: 9 }))
})
test('all-time grouping spans years, permits empty books and includes dates a day ahead', () => {
  const spend = (amount, category, date) => ({ ...toman, amount, category, date })
  const data = periodRange(
    'All time',
    [spend(50, 'Software', '2026-12-24'), spend(20, 'Travel', today), spend(40, 'Travel', '2023-06-01')],
    today,
    ui,
  )
  assert.deepEqual(groupExpenses(data), [
    ['Travel', 60],
    ['Software', 50],
  ])
  assert.deepEqual(
    data.buckets.map((b) => b.spent),
    [40, 0, 0, 70],
  )
  assert.equal(periodRange('All time', [], today, ui).earned, 0)
})
test('the all-currencies dashboard partitions profit by currency and keeps outstanding across periods', () => {
  const l = books(full)
  const rows = totalsByCurrency(l, l.transactions, ui)
  assert.deepEqual(
    rows.map((r) => [r.code, r.profit, r.outstanding]),
    [
      ['USD', 20000, 0],
      ['IRT', -150000, 0],
      ['EUR', 5000, 7500],
    ],
  )
  assert.equal(totalsByCurrency(l, [], ui)[2].outstanding, 7500)
})
test('drafts derive payment identity and currency from the invoice and read localized inputs', () => {
  const draft = {
    kind: 'revenue',
    name: ' Service ',
    date: today,
    customer,
    id: 'sale',
    amount: '۱۲٫۵',
    currency: 'USD',
    category: 'خدمات',
    lines: [],
    replaces: '',
    due: '',
    notes: '',
  }
  const sale = buildEntry(draft, localize('fa'))
  assert.equal(sale.amount, 1250)
  assert.equal(sale.name, 'Service')
  const edit = buildEntry({ ...draft, replaces: 'sale', id: 'next', currency: 'KWD' }, ui)
  assert.equal(edit.amount, 12500)
  checkWrite([...base, sale], edit)
  const p = buildEntry({ ...draft, kind: 'payment', customer: 'other', invoice: bill }, ui)
  assert.equal(p.ref, bill.id)
  assert.equal(p.customer, customer)
  assert.equal(p.currency, 'EUR')
  assert.equal(p.category, 'Invoice payment')
  assert.throws(() => buildEntry({ ...draft, kind: 'payment' }, ui))
  assert.throws(() => buildEntry({ ...draft, kind: 'expense', category: ' ' }, ui))
  const inv = buildEntry(
    { ...draft, kind: 'invoice', lines: [{ description: 'Logo', price: '20', qty: '3' }] },
    ui,
  )
  assert.equal(inv.amount, 6000)
  assert.equal(buildEntry({ ...draft, kind: 'customer' }, ui).currency, '')
})
test('a concurrent payment on a replaced invoice is visible without counting two receivables', () => {
  const changed = revise(bill, { currency: 'USD' })
  const l = books([...base, changed, payment])
  assert.equal(l.invoices.find((i) => i.id === bill.id).status, 'Review')
  assert.equal(currencyView(l, 'EUR', ui).outstanding, 0)
  assert.equal(currencyView(l, 'USD', ui).outstanding, 12500)
  assert.equal(customerTotals(l, customer).find((r) => r.currency === 'EUR').outstanding, 0)
})
