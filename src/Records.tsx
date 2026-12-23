import { useLocale } from './app/hooks.ts'
import { useState } from 'react'
import { ArrowRight, ArrowUpRight, ArrowDownLeft, FileText, Search, ChevronRight } from 'lucide-react'
import type { Entry } from './domain/entries.ts'
import { customerTotals, sum, type Ledger, type CurrencyView } from './domain/ledger.ts'
import { periodRange, groupExpenses } from './domain/reports.ts'
import { formatter } from './domain/money.ts'
import type { Message } from './domain/locale.ts'
import type { Open, Page } from './app/navigation.ts'
function Transaction({ e, l, open }: { e: Entry; l: Ledger; open: Open }) {
  const ui = useLocale(),
    { t, dateLabel, categoryLabel } = ui
  const expense = e.kind === 'expense'
  const Icon = expense ? ArrowUpRight : e.kind === 'payment' ? FileText : ArrowDownLeft
  const name = l.customer(e.customer)?.name
  return (
    <tr onClick={() => open('transaction', e.id)}>
      <td>
        <button className="record">
          <span className={'symbol ' + (expense ? 'red' : e.kind === 'payment' ? 'purple' : 'green')}>
            <Icon size={17} />
          </span>
          <span>
            {e.kind === 'payment' ? name : e.name}
            <small>{e.kind === 'payment' ? e.name : name || categoryLabel(e.category)}</small>
          </span>
        </button>
      </td>
      <td className="hide-sm">{dateLabel(e.date)}</td>
      <td className="hide-md">{categoryLabel(e.category)}</td>
      <td className="hide-sm">
        <span className={'badge ' + (expense ? 'expense' : 'income')}>
          {t(expense ? 'Expense' : 'Revenue')}
        </span>
      </td>
      <td className={'amount ' + (expense ? '' : 'positive')}>
        {expense ? '−' : '+'}
        {formatter(e.currency, ui)(e.amount)} <small>{e.currency}</small>
      </td>
    </tr>
  )
}
export function Records({
  page,
  l,
  open,
  go,
  data,
}: {
  page: Page
  l: Ledger
  open: Open
  go: (p: Page) => void
  data: { selected: Entry[] }
}) {
  const ui = useLocale(),
    { t, dateLabel, number, categoryLabel } = ui
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const { transactions, invoices, customers } = l
  const recent = page === 'Overview',
    invoiceMode = page === 'Invoices',
    clients = page === 'Customers'
  const matches = (...text: string[]) =>
    text.join(' ').toLowerCase().includes(query.trim().toLowerCase())
  const entries = recent
    ? data.selected.slice(0, 5)
    : transactions.filter(
        (e) =>
          matches(
            e.name,
            e.currency,
            categoryLabel(e.category),
            e.notes,
            l.customer(e.customer)?.name || '',
          ) &&
          (filter === 'All' || (filter === 'Expenses' ? e.kind === 'expense' : e.kind !== 'expense')),
      )
  const bills = invoices.filter(
    (i) =>
      matches(i.name, i.currency, l.customer(i.customer)?.name || '') &&
      (filter === 'All' ||
        (filter === 'Open' ? i.balance > 0 && i.status !== 'Review' : i.status === filter)),
  )
  const people = customers.filter((c) => matches(c.name, c.notes))
  const filters: Message[] = invoiceMode
    ? ['All', 'Open', 'Overdue', 'Paid', 'Overpaid']
    : ['All', 'Revenue', 'Expenses']
  const headers: Message[] = invoiceMode
    ? ['Invoice', 'Due date', 'Status', 'Total', 'Balance']
    : clients
      ? ['Customer', 'Invoices', 'Received', 'Outstanding']
      : ['Description', 'Date', 'Category', 'Type', 'Amount']
  const count = clients ? people.length : invoiceMode ? bills.length : entries.length
  return (
    <section className="card records">
      {recent ? (
        <div className="between table-title">
          <h2>{t('Recent transactions')}</h2>
          <button className="link" onClick={() => go('Transactions')}>
            {t('View all')} <ArrowRight size={15} />
          </button>
        </div>
      ) : (
        <div className="tools">
          <div className="search">
            <Search size={17} />
            <input
              type="search"
              value={query}
              placeholder={t('Search')}
              aria-label={t('Search') + ' · ' + t(page)}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {!clients && (
            <select aria-label={t('Filter')} value={filter} onChange={(e) => setFilter(e.target.value)}>
              {filters.map((k) => (
                <option key={k} value={k}>
                  {t(k)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {count === 0 ? (
        <div className="empty">
          {t(query || filter !== 'All' ? 'No matches' : recent ? 'No transactions' : 'No records')}
        </div>
      ) : (
        <table>
          <thead>
            <tr>
              {headers.map((h) => (
                <th
                  key={h}
                  className={
                    ['Date', 'Type', 'Due date', 'Total', 'Received', 'Invoices'].includes(h)
                      ? 'hide-sm'
                      : h === 'Category'
                        ? 'hide-md'
                        : ''
                  }
                >
                  {t(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {clients
              ? people.map((c) => {
                  const totals = customerTotals(l, c.id)
                  const bills = invoices.filter((i) => i.customer === c.id)
                  return (
                    <tr key={c.id} onClick={() => open('profile', c.id)}>
                      <td>
                        <button className="record">
                          <span className="symbol purple">{c.name.slice(0, 1).toUpperCase()}</span>
                          <span>
                            {c.name}
                            <small>{c.notes.split('\n')[0]}</small>
                          </span>
                        </button>
                      </td>
                      <td className="hide-sm">{number(bills.length)}</td>
                      <td className="hide-sm">
                        {totals.map((r) => (
                          <div key={r.currency}>
                            {formatter(r.currency, ui)(r.received)} {r.currency}
                          </div>
                        ))}
                      </td>
                      <td className="amount">
                        {totals.map((r) => (
                          <div key={r.currency}>
                            {formatter(r.currency, ui)(r.outstanding)} {r.currency}
                          </div>
                        ))}
                        <ChevronRight size={14} />
                      </td>
                    </tr>
                  )
                })
              : invoiceMode
                ? bills.map((i) => (
                    <tr key={i.id} onClick={() => open('view', i.id)}>
                      <td>
                        <button className="record">
                          <span>
                            {i.name}
                            <small>{l.customer(i.customer)?.name}</small>
                          </span>
                        </button>
                      </td>
                      <td className="hide-sm">{dateLabel(i.due)}</td>
                      <td>
                        <span className={'badge ' + i.status}>{t(i.status)}</span>
                      </td>
                      <td className="hide-sm">{formatter(i.currency, ui)(i.amount)}</td>
                      <td className="amount">
                        {formatter(i.currency, ui)(i.balance)} <small>{i.currency}</small>
                      </td>
                    </tr>
                  ))
                : entries.map((e) => <Transaction key={e.id} e={e} l={l} open={open} />)}
          </tbody>
        </table>
      )}
    </section>
  )
}

export function Report({ l, data }: { l: CurrencyView; data: ReturnType<typeof periodRange> }) {
  const { t, categoryLabel } = useLocale()
  const { money } = l
  return (
    <section className="card report">
      <h2>
        {l.business.name} · {l.currency}
      </h2>
      <p>{t('CashReport')}</p>
      <h3>{t('Revenue')}</h3>
      {['revenue', 'payment'].map((k) => (
        <div className="between" key={k}>
          <span>{t(k === 'revenue' ? 'Direct revenue' : 'Invoice payments')}</span>
          <span>{money(sum(data.revenue.filter((e) => e.kind === k)))}</span>
        </div>
      ))}
      <div className="between subtotal">
        <b>{t('Total revenue')}</b>
        <b>{money(data.earned)}</b>
      </div>
      <h3>{t('Expenses')}</h3>
      {groupExpenses(data).map(([name, amount]) => (
        <div className="between" key={name}>
          <span>{categoryLabel(name)}</span>
          <span>{money(amount)}</span>
        </div>
      ))}
      <div className="between subtotal">
        <b>{t('Total expenses')}</b>
        <b>{money(data.spent)}</b>
      </div>
      <div className="between balance">
        <b>{t(data.profit < 0 ? 'Net loss' : 'Net profit')}</b>
        <b>{money(data.profit)}</b>
      </div>
    </section>
  )
}
