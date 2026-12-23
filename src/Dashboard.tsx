import { useFolio, useLocale } from './app/hooks.ts'
import type { Ledger } from './domain/ledger.ts'
import { useMemo } from 'react'
import { currencyView } from './domain/ledger.ts'
import { periodRange, periodEntries, totalsByCurrency } from './domain/reports.ts'
import { Navigation, Header } from './Navigation'
import { Records, Report } from './Records'
import { Metrics, Charts } from './Overview'

function Summary({ l, selected }: { l: Ledger; selected: Ledger['transactions'] }) {
  const ui = useLocale(),
    { t } = ui,
    filter = useFolio((s) => s.filter)
  return (
    <section className="card totals">
      <h2>{t('All currencies')}</h2>
      <p>{t('mixed')}</p>
      <div className="total-scroll">
        <table>
          <thead>
            <tr>
              {(['Currency', 'Revenue', 'Expenses', 'Net profit', 'Outstanding'] as const).map((h) => (
                <th key={h}>{t(h)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {totalsByCurrency(l, selected, ui).map(({ code, money, outstanding, ...row }) => {
              return (
                <tr key={code}>
                  <td>
                    <button className="link" onClick={() => filter(code)}>
                      {code}
                    </button>
                  </td>
                  <td data-label={t('Revenue')}>{money(row.earned)}</td>
                  <td data-label={t('Expenses')}>{money(row.spent)}</td>
                  <td data-label={t(row.profit < 0 ? 'Net loss' : 'Net profit')}>{money(row.profit)}</td>
                  <td data-label={t('Outstanding')}>{money(outstanding)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
export function Dashboard({ l }: { l: Ledger }) {
  const ui = useLocale(),
    { t } = ui,
    page = useFolio((s) => s.page),
    period = useFolio((s) => s.period),
    today = useFolio((s) => s.today)
  const menu = useFolio((s) => s.menu),
    showMenu = useFolio((s) => s.showMenu),
    open = useFolio((s) => s.open),
    go = useFolio((s) => s.go)
  const choice = useFolio((s) => s.currency),
    error = useFolio((s) => (s.modal ? '' : s.error))
  const currency =
    page === 'Customers'
      ? ''
      : l.codes.includes(choice)
        ? choice
        : l.codes.length === 1
          ? l.codes[0]
          : ''
  const view = useMemo(() => (currency ? currencyView(l, currency, ui) : undefined), [l, currency, ui])
  const data = useMemo(
    () => (view ? periodRange(period, view.transactions, today, ui) : undefined),
    [period, view, today, ui],
  )
  const recent = data ?? periodEntries(period, l.transactions, today)
  const review = l.invoices.filter((i) => i.status === 'Review' || i.status === 'Overpaid')
  const overview = page === 'Overview',
    report = page === 'Profit & loss'
  return (
    <>
      <aside className={menu ? 'expanded' : ''}>
        <Navigation l={l} />
      </aside>
      {menu && <div className="shade" onClick={() => showMenu(false)} />}
      <main>
        <Header l={l} currency={currency} />
        {error && (
          <div className="error" role="alert">
            {error}{' '}
            <button className="link" onClick={() => open('workspace')}>
              {t('Workspace')}
            </button>
          </div>
        )}
        {l.collisions.length > 0 && (
          <div className="error">
            {t('collision')} {l.collisions.map((e) => e.name).join(', ')}
          </div>
        )}
        {review.length > 0 && (
          <div className="error">
            {t('Check payments')}{' '}
            {review.map((i) => (
              <button key={i.id} className="link" onClick={() => open('view', i.id)}>
                {i.name} · {t(i.status)}
              </button>
            ))}
          </div>
        )}

        {(overview || report) &&
          (!view || !data ? (
            <Summary l={l} selected={recent.selected} />
          ) : report ? (
            <Report l={view} data={data} />
          ) : (
            <>
              <Metrics l={view} data={data} />
              <Charts l={view} data={data} />
            </>
          ))}
        {!report && <Records key={page} l={view ?? l} page={page} go={go} open={open} data={recent} />}
      </main>
    </>
  )
}
