import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demo, localizeDemo } from '../src/demo.ts'
import {
  day as dateIn,
  localize,
  addDays,
  languages,
  preferences,
  translations,
  scale,
  decode,
  row,
  header,
  formatter,
  parseAmount,
  explain,
} from '../src/ledger.ts'
import { entry, today as date, ledger, periodRange, checkWrite } from './fixtures.mjs'
test('only demo descriptions change language, even after saving practice entries', () => {
  const records = JSON.parse(
    JSON.stringify([...demo(date), entry('revenue', 'Consulting', { amount: 550 })]),
  )

  const localized = localizeDemo(records, localize('de').t)
  assert.equal(localized.find((e) => e.kind === 'revenue').name, 'Beratung')
  assert.equal(localized.at(-1).name, 'Consulting')
  assert.equal(localized.find((e) => e.kind === 'invoice').items[0].description, 'Produktfotografie')
  assert.equal(records.find((e) => e.kind === 'invoice').items[0].description, 'Product photography')
  assert.equal(ledger(localized).outstanding, ledger(records).outstanding)
})
test('each locale contains all messages and keeps interpolation fields', () => {
  const keys = Object.keys(translations.en).sort()
  const fields = (text) => (text.match(/\{\w+\}/g) || []).sort()
  for (const language of Object.keys(languages)) {
    const ui = localize(language),
      { categoryLabel, categoryCode, number, t } = ui
    const messages = translations[language]
    assert.deepEqual(Object.keys(messages).sort(), keys)
    for (const key of keys) {
      assert.ok(messages[key].trim(), language + ' ' + key)
      assert.deepEqual(fields(messages[key]), fields(translations.en[key]), language + ' ' + key)
    }
    assert.ok(t('voidConfirm', { name: 'A', amount: 123 }).includes('123'))
    assert.equal(categoryCode(categoryLabel('Rent')), 'Rent')
    assert.equal(categoryLabel('My category'), 'My category')
    for (const currency of ['USD', 'KWD', 'IRR']) {
      const value = number(1234 / scale(currency), { useGrouping: false, maximumFractionDigits: 3 })
      assert.equal(parseAmount(value, currency, ui), 1234)
    }
  }
})
test('uses language subtags and falls back for unsupported preferences', () => {
  assert.deepEqual(preferences('zh-Hans-CN', 'Asia/Shanghai'), { language: 'zh', zone: 'Asia/Shanghai' })
  assert.equal(preferences('es-MX', 'UTC').language, 'es')
  assert.deepEqual(preferences('unknown', 'Invalid/Zone'), preferences('en', ''))
})
test('native decimal input preserves minor units and rejects ambiguous grouped amounts', () => {
  const fa = localize('fa')
  assert.equal(parseAmount('۱۲۳٫۴۵', 'USD', fa), 12345)
  assert.equal(parseAmount('١٢٣٫٤٥', 'USD', fa), 12345)
  assert.throws(() => parseAmount('۱٫۵', 'IRR', fa))
  assert.match(formatter('USD', fa)(12345), /۱۲۳/)
  assert.match(fa.dateLabel('2026-03-20'), /۲۰۲۶/)
  const de = localize('de')
  assert.equal(parseAmount('12,05', 'EUR', de), 1205)
  assert.equal(parseAmount('12.05', 'EUR', de), 1205)
  assert.throws(() => parseAmount('1.234,56', 'EUR', de))
  assert.throws(() => parseAmount('12,345', 'EUR', de))
})

test('the same instant selects different accounting months without shifting the saved ledger', () => {
  const now = new Date('2026-12-31T21:00:00Z')
  const bill = entry('invoice', 'INV-A', {
    date: '2026-12-31',
    due: '2026-12-31',
    customer: 'A',
    amount: 500,
    items: [{ description: 'تعرفه', qty: 1, price: 500 }],
  })
  const events = [
    entry('business', 'My Shop', { currency: 'USD' }),
    entry('customer', 'Client', { id: 'A' }),
    bill,
    entry('expense', 'A', { date: '2026-12-31', amount: 100, category: 'Rent' }),
    entry('revenue', 'B', { date: '2027-01-01', amount: 200, category: 'Services' }),
  ]
  const saved = [header, ...events.map(row)]
  const { dateLabel } = localize('en')
  const usDay = dateIn(now, 'America/Los_Angeles')
  assert.equal(usDay, '2026-12-31')
  const us = ledger(events, usDay)
  assert.equal(us.invoices[0].status, 'Unpaid')
  assert.equal(periodRange('This month', us.transactions, usDay).profit, -100)
  const label = dateLabel(bill.due)
  const irDay = dateIn(now, 'Asia/Tehran')
  assert.equal(irDay, '2027-01-01')
  assert.equal(dateLabel(bill.due), label)
  const ir = ledger(events, irDay)
  assert.equal(ir.invoices[0].status, 'Overdue')
  assert.equal(periodRange('This year', ir.transactions, irDay).profit, 200)
  assert.equal(periodRange('Last month', ir.transactions, irDay).profit, -100)
  assert.equal(periodRange('Last 6 months', ir.transactions, irDay).buckets.at(-1).key, '2027-01')

  const { categoryLabel } = localize('fa')
  assert.deepEqual(decode(saved), events)
  assert.equal(ledger(events).currency, 'USD')
  assert.equal(categoryLabel('Rent'), 'اجاره')
})
test('calendar dates handle DST, the date line and leap years', () => {
  const day = (d) => dateIn(d, 'America/New_York')
  assert.equal(day(new Date('2026-03-08T04:59:59Z')), '2026-03-07')
  assert.equal(day(new Date('2026-03-08T05:00:00Z')), '2026-03-08')
  assert.equal(day(new Date('2026-03-09T04:00:00Z')), '2026-03-09')
  assert.equal(addDays('2026-03-01', 14), '2026-03-15')
  assert.equal(addDays('2024-02-28', 1), '2024-02-29')
  const { t } = localize('ar')
  const today = dateIn(new Date('2026-12-22T11:00Z'), 'Pacific/Kiritimati')
  const business = entry('business', 'A', { currency: 'EUR' })
  assert.equal(business.date, today)
  assert.throws(
    () => checkWrite([business], entry('revenue', 'B', { amount: 100, date: addDays(today, 1) })),
    (e) => explain(e, t) === t('futureError'),
  )
})
