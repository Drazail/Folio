import { issue, asDate, calendarDay, type Locale } from './locale.ts'
import { sum, currencyView, type Ledger } from './ledger.ts'
import type { Entry } from './entries.ts'
export function summarize(transactions: Entry[]) {
  if (transactions.some((e) => e.currency !== transactions[0].currency)) throw issue('mixed')
  const expenses = transactions.filter((e) => e.kind === 'expense')
  const revenue = transactions.filter((e) => e.kind === 'payment' || e.kind === 'revenue')
  const earned = sum(revenue),
    spent = sum(expenses)
  return { expenses, revenue, earned, spent, profit: earned - spent }
}
export const periods = ['Last 6 months', 'This month', 'Last month', 'This year', 'All time'] as const
export type Period = (typeof periods)[number]
export function periodEntries(period: Period, transactions: Entry[], today: string) {
  const now = asDate(today),
    y = now.getUTCFullYear(),
    m = now.getUTCMonth()
  const start =
    period === 'All time'
      ? transactions.at(-1)?.date || today
      : calendarDay(
          y,
          period === 'This year'
            ? 0
            : m - (period === 'Last month' ? 1 : period === 'Last 6 months' ? 5 : 0),
          1,
        )
  let end = period === 'Last month' ? calendarDay(y, m, 0) : today
  // A partner in a later time zone may have already posted tomorrow's entries.
  if (period === 'All time' && transactions[0]?.date > end) end = transactions[0].date
  const selected = transactions.filter((e) => e.date >= start && e.date <= end)
  return { start, end, selected }
}
export function periodRange(period: Period, transactions: Entry[], today: string, ui: Locale) {
  const { number, dateLabel } = ui
  const { start, end, selected } = periodEntries(period, transactions, today)
  const first = asDate(start),
    last = asDate(end)
  const years = last.getUTCFullYear() - first.getUTCFullYear()
  const count = years * 12 + last.getUTCMonth() - first.getUTCMonth() + 1
  const byDay = count === 1,
    byYear = count > 18
  const buckets = Array.from(
    { length: byDay ? last.getUTCDate() : byYear ? years + 1 : count },
    (_, i) => {
      const date = calendarDay(
        first.getUTCFullYear() + (byYear ? i : 0),
        byYear ? 0 : first.getUTCMonth() + (byDay ? 0 : i),
        byDay ? i + 1 : 1,
      )
      const key = date.slice(0, byDay ? 10 : byYear ? 4 : 7)
      const label = byDay
        ? number(i + 1)
        : dateLabel(date, byYear ? { year: 'numeric' } : { month: 'short' })
      const title = dateLabel(
        date,
        byDay ? undefined : byYear ? { year: 'numeric' } : { month: 'long', year: 'numeric' },
      )
      return { label, key, title, ...summarize(selected.filter((e) => e.date.startsWith(key))) }
    },
  )
  return { selected, buckets, ...summarize(selected) }
}
export function groupExpenses(data: ReturnType<typeof periodRange>) {
  const categories = new Map<string, number>()
  for (const e of data.expenses) categories.set(e.category, (categories.get(e.category) ?? 0) + e.amount)
  return Array.from(categories).sort((a, b) => b[1] - a[1])
}
export function totalsByCurrency(l: Ledger, selected: Entry[], ui: Locale) {
  return l.codes.map((code) => {
    const { money, outstanding } = currencyView(l, code, ui)
    const { earned, spent, profit } = summarize(selected.filter((e) => e.currency === code))
    return { code, money, outstanding, earned, spent, profit }
  })
}
