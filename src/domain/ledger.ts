import { issue, type Locale } from './locale.ts'
import { validEntry, validLink, type Entry } from './entries.ts'
import { formatter } from './money.ts'

export function sum(entries: Entry[]) {
  if (entries.some((e) => e.currency !== entries[0].currency)) throw issue('mixed')
  return entries.reduce((a, b) => a + b.amount, 0)
}
// Sheet appends can race. Only the first revision of a given version takes effect.
function resolve(events: Entry[]) {
  const hidden = new Set<string>()
  const accepted: Entry[] = []
  const collisions: Entry[] = []
  // Financial records always reference the first customer ID. Only the latest
  // accepted version can be replaced, including when two Sheet appends race.
  const idByRevision = new Map<string, string>()
  const customerVersions = new Map<string, Entry>()
  for (const e of events) {
    if (e.kind === 'customer') {
      const id = e.replaces ? idByRevision.get(e.replaces) : e.id
      if (!id) {
        collisions.push(e)
        continue
      }
      idByRevision.delete(e.replaces)
      idByRevision.set(e.id, id)
      customerVersions.set(id, e)
      continue
    }
    const target = e.kind === 'void' ? e.ref : e.replaces
    if (target && hidden.has(target)) {
      collisions.push(e)
      continue
    }
    if (target) hidden.add(target)
    accepted.push(e)
  }
  // Keep an invoice visible for review when a payment raced a void or revision.
  const conflicts = new Set(
    accepted
      .filter((e) => e.kind === 'payment' && !hidden.has(e.id) && hidden.has(e.ref))
      .map((e) => e.ref),
  )
  return {
    active: accepted.filter((e) => !hidden.has(e.id) || conflicts.has(e.id)),
    conflicts,
    collisions,
    customerVersions,
    idByRevision,
  }
}
export function ledger(events: Entry[], today: string, ui: Locale) {
  const business = events[0]
  const { active, conflicts, collisions, customerVersions, idByRevision } = resolve(events)
  const recent = [
    ...new Set(
      active
        .slice()
        .reverse()
        .map((e) => e.currency)
        .filter(Boolean),
    ),
  ]
  active.reverse().sort((a, b) => b.date.localeCompare(a.date))
  const customers = Array.from(customerVersions, ([id, e]) =>
    e.id === id ? e : { ...e, id, replaces: '' },
  ).sort((a, b) => a.name.localeCompare(b.name, ui.locale))
  const transactions = active.filter((e) => ['expense', 'revenue', 'payment'].includes(e.kind))
  const invoices = active
    .filter((e) => e.kind === 'invoice')
    .map((e) => {
      const payments = transactions.filter((p) => p.kind === 'payment' && p.ref === e.id)
      const paid = sum(payments),
        balance = e.amount - paid
      const status = conflicts.has(e.id)
        ? 'Review'
        : balance < 0
          ? 'Overpaid'
          : balance === 0
            ? 'Paid'
            : e.due < today
              ? 'Overdue'
              : paid
                ? 'Partial'
                : 'Unpaid'
      return { ...e, paid, balance, status, payments } as const
    })

  const customer = (id: string) => customers.find((c) => c.id === id)
  const customerVersion = (id: string) => customerVersions.get(id)
  const editTarget = (id: string) =>
    customerVersion(idByRevision.get(id) ?? '') ??
    invoices.find((e) => e.id === id) ??
    transactions.find((e) => e.id === id)
  const codes = [...new Set([business.currency, ...recent])]
  return {
    business,
    customers,
    customer,
    customerVersion,
    editTarget,
    transactions,
    invoices,
    codes,
    recent,
    collisions,
  }
}
export type Ledger = ReturnType<typeof ledger>
// A superseded invoice can still appear for payment reconciliation, but is never a second receivable.
function outstandingBalance(invoices: Ledger['invoices']) {
  return invoices.reduce(
    (sum, i) => (i.status === 'Review' ? sum : sum + Math.max(i.balance, 0)),
    0,
  )
}
export function currencyView(l: Ledger, currency: string, ui: Locale) {
  const invoices = l.invoices.filter((i) => i.currency === currency)
  const transactions = l.transactions.filter((e) => e.currency === currency)
  const outstanding = outstandingBalance(invoices)
  return { ...l, invoices, transactions, outstanding, currency, money: formatter(currency, ui) }
}
export type CurrencyView = ReturnType<typeof currencyView>
export function customerTotals(l: Ledger, id: string) {
  return l.codes
    .map((currency) => {
      const sales = l.transactions.filter(
        (e) => e.kind !== 'expense' && e.customer === id && e.currency === currency,
      )
      const bills = l.invoices.filter((i) => i.customer === id && i.currency === currency)
      return {
        currency,
        received: sum(sales),
        outstanding: outstandingBalance(bills),
        count: sales.length + bills.length,
      }
    })
    .filter((r) => r.count)
}
export function checkWrite(events: Entry[], e: Entry, today: string, ui: Locale) {
  const l = ledger(events, today, ui)
  const seen = new Map(events.map((item) => [item.id, item]))
  if (seen.has(e.id)) throw issue('conflict')
  if (e.date > today) throw issue('futureError')
  const old = e.replaces ? l.editTarget(e.replaces) : undefined
  if (e.kind === 'customer' && e.replaces && !old) throw issue('versionConflict')
  if (
    e.replaces &&
    (!old || old.kind !== e.kind || old.ref !== e.ref || ('paid' in old && old.paid))
  )
    throw issue('editError')
  const invoice = l.invoices.find((i) => i.id === e.ref)
  if (
    e.kind === 'payment' &&
    (!invoice ||
      invoice.customer !== e.customer ||
      invoice.currency !== e.currency ||
      invoice.status === 'Review' ||
      e.amount > invoice.balance + (old?.amount ?? 0) ||
      e.date < invoice.date)
  )
    throw issue('paymentError')
  if (
    e.kind === 'void' &&
    (invoice?.paid || (!invoice && !l.transactions.some((t) => t.id === e.ref)))
  )
    throw issue('voidError')
  if (
    e.kind === 'invoice' &&
    (l.invoices.some((i) => i.id !== e.replaces && i.name.toLowerCase() === e.name.toLowerCase()) ||
      e.due < e.date)
  )
    throw issue('invoiceError')
  if (!e.name.trim() || (e.customer && !l.customer(e.customer))) throw issue('customerError')
  if (!validEntry(e) || !validLink(e, seen)) throw issue('entryError')
}
