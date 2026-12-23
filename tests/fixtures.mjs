import * as core from '../src/ledger.ts'
import { saveEntry as save } from '../src/providers/storage.ts'
export const ui = core.localize('en')
export const today = '2026-12-23'
export const entry = (kind, name, fields = {}) =>
  core.entry(kind, name, {
    id: crypto.randomUUID(),
    date: today,
    currency: ['customer', 'void'].includes(kind) ? '' : 'USD',
    ...fields,
  })
export const ledger = (events, date = today) =>
  core.currencyView(core.ledger(events, date, ui), events[0].currency, ui)
export const checkWrite = (events, e) => core.checkWrite(events, e, today, ui)
export const parseAmount = (amount, code) => core.parseAmount(amount, code, ui)
export const periodRange = (p, entries, date = today) => core.periodRange(p, entries, date, ui)
export const saveEntry = (conn, e, previous) =>
  save(conn, e, previous, today, ui, new AbortController().signal)
