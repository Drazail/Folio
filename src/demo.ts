import { asDate, calendarDay, addDays, type Translate, type Message } from './domain/locale.ts'
import { entry as build, type Entry, type Kind } from './domain/entries.ts'

// Only generated examples carry a translation key. Practice entries stay as typed.
type Example = Entry & { sampleLabel?: Message }
export function localizeDemo(events: Example[], t: Translate): Entry[] {
  return events.map((e) => {
    if (!e.sampleLabel) return e
    const label = t(e.sampleLabel)
    return e.kind === 'invoice'
      ? { ...e, items: e.items.map((item) => ({ ...item, description: label })) }
      : { ...e, name: label }
  })
}

export function demo(today: string) {
  let sequence = 0
  const entry = (kind: Kind, name: string, fields: Partial<Entry>) =>
    build(kind, name, {
      id: 'example-' + ++sequence,
      date: today,
      currency: kind === 'customer' ? '' : 'USD',
      ...fields,
    })
  const now = asDate(today)
  const date = (ago: number, d: number) =>
    calendarDay(now.getUTCFullYear(), now.getUTCMonth() - ago, ago ? d : Math.min(now.getUTCDate(), d))
  const customers = ['Bright Studio', 'Acme Co.', 'Olive & Oak', 'Luna Creative', 'Orbit Labs'].map(
    (n, i) =>
      entry('customer', n, {
        notes: [
          'hello@bright.example',
          'sam@acme.example',
          'team@olive.example',
          'hi@luna.example',
          'billing@orbit.example',
        ][i],
        date: date(6, 2),
      }),
  )
  const events: Example[] = [
    entry('business', 'North Studio', { notes: 'hello@north.example' }),
    ...customers,
  ]
  const bill = (
    i: number,
    number: string,
    item: Message,
    amount: number,
    ago: number,
    d: number,
    due: string,
  ) => {
    const invoice = entry('invoice', 'INV-' + number, {
      date: date(ago, d),
      customer: customers[i].id,
      due,
      amount: amount * 100,
      items: [{ description: item, qty: 1, price: amount * 100 }],
    })
    events.push({ ...invoice, sampleLabel: item })
    return invoice
  }
  const later = (days: number) => addDays(today, days)
  bill(2, '1021', 'Product photography', 1200, 1, 3, date(1, 24))
  bill(4, '1022', 'Website design', 1850, 0, 1, later(8))
  const partial = bill(3, '1023', 'Brand strategy', 1600, 0, 1, later(14))
  const last = bill(0, '1024', 'Design retainer', 2400, 0, 1, later(21))
  const expense = (
    name: Message | 'Adobe Creative Cloud',
    category: string,
    value: number,
    ago: number,
    d: number,
  ) =>
    events.push({
      ...entry('expense', name, { category, date: date(ago, d), amount: value * 100 }),
      sampleLabel: name === 'Adobe Creative Cloud' ? undefined : name,
    })
  const sale = (name: Message, value: number, i: number, ago: number, d: number) =>
    events.push({
      ...entry('revenue', name, {
        category: 'Services',
        customer: customers[i].id,
        date: date(ago, d),
        amount: value * 100,
      }),
      sampleLabel: name,
    })
  ;[3100, 5450, 3920, 6740, 4900, 7320].forEach((amount, i) => {
    const ago = 5 - i
    const spent = [1280, 2140, 1500, 2750, 1920, 2580][i]
    sale('Consulting', 1400, 1, ago, 3)
    expense('Studio rent', 'Rent', 800, ago, 5)
    expense('Adobe Creative Cloud', 'Software', 280, ago, 8)
    if (ago) sale('Design services', amount - 1400, i, ago, 11)
    expense('Social campaigns', 'Marketing', Math.floor((spent - 1080) * 0.6), ago, 13)
    expense('Studio supplies', 'Supplies', Math.ceil((spent - 1080) * 0.4) - 50, ago, 16)
    expense('Figma subscription', 'Software', 50, ago, 18)
  })
  const payment = (inv: typeof last, d: number, amount: number) =>
    events.push(
      entry('payment', inv.name, {
        amount: amount * 100,
        customer: inv.customer,
        date: date(0, d),
        ref: inv.id,
        category: 'Invoice payment',
      }),
    )
  payment(partial, 19, 800)
  sale('Website development', 2720, 4, 0, 20)
  payment(last, now.getUTCDate(), 2400)
  return events
}
