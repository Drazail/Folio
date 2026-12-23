import { entry, invoiceItems, total, type Entry, type Line } from './entries.ts'
import { issue, type Locale } from './locale.ts'
import { parseAmount } from './money.ts'

export type Draft = {
  kind: 'customer' | 'revenue' | 'expense' | 'invoice' | 'payment'
  id: string
  date: string
  currency: string
  name: string
  notes: string
  customer: string
  due: string
  amount: string
  category: string
  lines: Line[]
  invoice?: Entry
  replaces: string
}
export function buildEntry(d: Draft, ui: Locale) {
  const { kind, id, date, notes, replaces } = d
  if (kind === 'customer')
    return entry(kind, d.name.trim(), { id, date, notes, replaces, currency: '' })
  const invoice = kind === 'payment' ? d.invoice : undefined
  if (kind === 'payment' && !invoice) throw issue('paymentError')
  if ((kind === 'revenue' || kind === 'expense') && !d.category.trim()) throw issue('categoryError')
  const currency = invoice?.currency ?? d.currency
  const items = kind === 'invoice' ? invoiceItems(d.lines, currency, ui) : []
  const amount = kind === 'invoice' ? total(items) : parseAmount(d.amount, currency, ui)
  return entry(kind, invoice?.name ?? d.name.trim(), {
    id,
    date,
    notes,
    currency,
    items,
    amount,
    replaces,
    category: invoice ? 'Invoice payment' : ui.categoryCode(d.category.trim()),
    customer: invoice?.customer ?? d.customer,
    ref: invoice?.id ?? '',
    due: d.due,
  })
}
