import { asDate, issue, type Locale } from './locale.ts'
import { currencies, parseAmount } from './money.ts'
export const kinds = [
  'business',
  'customer',
  'invoice',
  'payment',
  'expense',
  'revenue',
  'void',
] as const
export type Kind = (typeof kinds)[number]
export type Item = { description: string; qty: number; price: number }
export type Entry = {
  id: string
  currency: string
  replaces: string
  kind: Kind
  date: string
  name: string
  amount: number
  customer: string
  category: string
  ref: string
  notes: string
  due: string
  items: Item[]
}

export type Fields = Pick<Entry, 'id' | 'date' | 'currency'> & Partial<Omit<Entry, 'kind' | 'name'>>
export function entry(kind: Kind, name: string, fields: Fields): Entry {
  return {
    kind,
    name,
    amount: 0,
    customer: '',
    category: '',
    ref: '',
    notes: '',
    due: '',
    items: [],
    replaces: '',
    ...fields,
  }
}
export type Line = { description: string; qty: string; price: string }
export function invoiceItems(lines: Line[], code: string, ui: Locale): Item[] {
  const items = lines.map((line) => {
    const qty = ui.normalizeNumber(line.qty)
    if (!line.description.trim() || !/^\d+$/.test(qty) || !positive(Number(qty)))
      throw issue('itemError')
    return {
      description: line.description.trim(),
      qty: Number(qty),
      price: parseAmount(line.price, code, ui),
    }
  })
  if (!positive(total(items))) throw issue('itemError')
  return items
}
export function total(items: Item[]) {
  return items.reduce((sum, i) => sum + i.price * i.qty, 0)
}
const positive = (n: number) => Number.isSafeInteger(n) && n > 0
const validDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  Number.isFinite(asDate(s).getTime()) &&
  asDate(s).toISOString().slice(0, 10) === s
export function validEntry(value: unknown): value is Entry {
  if (!value || typeof value !== 'object') return false
  const e = value as Entry
  return (
    [e.id, e.date, e.name, e.customer, e.category, e.ref, e.notes, e.due, e.replaces, e.currency].every(
      (v) => typeof v === 'string',
    ) &&
    !!e.id &&
    !!e.name.trim() &&
    (['customer', 'void'].includes(e.kind) ? e.currency === '' : currencies.includes(e.currency)) &&
    (['payment', 'void'].includes(e.kind) ? !!e.ref : !e.ref) &&
    (!e.replaces || ['customer', 'payment', 'invoice', 'expense', 'revenue'].includes(e.kind)) &&
    (e.kind !== 'customer' || (!e.customer && e.amount === 0)) &&
    kinds.includes(e.kind) &&
    validDate(e.date) &&
    Array.isArray(e.items) &&
    Number.isSafeInteger(e.amount) &&
    (!['expense', 'revenue', 'invoice', 'payment'].includes(e.kind) || positive(e.amount)) &&
    (e.kind !== 'invoice' ||
      (validDate(e.due) &&
        e.due >= e.date &&
        !!e.customer &&
        e.items.every(
          (it) =>
            it &&
            positive(it.qty) &&
            positive(it.price) &&
            typeof it.description === 'string' &&
            !!it.description.trim(),
        ) &&
        total(e.items) === e.amount))
  )
}

export function validLink(e: Entry, seen: ReadonlyMap<string, Entry>) {
  const target = seen.get(e.ref)
  const previous = seen.get(e.replaces)
  if (e.replaces && (previous?.kind !== e.kind || previous.ref !== e.ref)) return false
  const customer = seen.get(e.customer)
  if (e.customer && (customer?.kind !== 'customer' || customer.replaces)) return false
  if (e.kind === 'payment')
    return (
      target?.kind === 'invoice' &&
      target.customer === e.customer &&
      target.currency === e.currency &&
      target.date <= e.date
    )
  if (e.kind === 'void')
    return !!target && ['revenue', 'expense', 'payment', 'invoice'].includes(target.kind)
  return (e.kind === 'business') === (seen.size === 0)
}
