import { issue } from './locale.ts'
import { validEntry, validLink, type Entry, type Kind, type Item } from './entries.ts'
export const header = [
  'Folio v2 • ID',
  'Type',
  'Date',
  'Name',
  'Amount (minor units)',
  'Customer ID',
  'Category',
  'Reference ID',
  'Notes',
  'Due',
  'Currency',
  'Replaces ID',
  'Items',
]
export const row = (e: Entry) => [
  e.id,
  e.kind,
  e.date,
  e.name,
  String(e.amount),
  e.customer,
  e.category,
  e.ref,
  e.notes,
  e.due,
  e.currency,
  e.replaces,
  JSON.stringify(e.items),
]
export function decode(rows: string[][]) {
  if (!rows?.[0] || header.some((v, i) => v !== rows[0][i])) throw issue('sheetError')
  const seen = new Map<string, Entry>()
  for (const [i, values] of rows.entries()) {
    if (!i || !values.length) continue
    const [id, kind, date, name, raw, customer, category, ref, notes, due, currency, replaces, lines] =
      values.map(String)
    const amount = Number(raw)
    try {
      const items: Item[] = JSON.parse(lines)
      const e = {
        id,
        kind: kind as Kind,
        date,
        name,
        amount,
        customer,
        category,
        ref,
        notes,
        due,
        items,
        currency,
        replaces,
      }
      if (!validEntry(e) || (!seen.has(id) && !validLink(e, seen))) throw Error()
      if (seen.has(id) && JSON.stringify(seen.get(id)) !== JSON.stringify(e)) throw Error()
      seen.set(id, e)
    } catch {
      throw issue('rowError', { row: i + 1 })
    }
  }
  const events = Array.from(seen.values())
  if (events[0]?.kind !== 'business') throw issue('businessError')
  return events
}

export function decodeBook(raw: unknown): Entry[] {
  const book = raw as { version: number; entries: Entry[] }
  if (book?.version !== 2 || !Array.isArray(book.entries) || book.entries[0]?.kind !== 'business')
    throw issue('invalidFile')
  const seen = new Map<string, Entry>()
  for (const e of book.entries) {
    if (!validEntry(e) || seen.has(e.id) || !validLink(e, seen)) throw issue('invalidFile')
    seen.set(e.id, e)
  }
  return book.entries
}
