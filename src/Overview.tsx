import { useLocale } from './app/hooks.ts'
import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Clock3, TrendingUp } from 'lucide-react'
import { periodRange, groupExpenses } from './domain/reports.ts'
import { scale } from './domain/money.ts'
import type { CurrencyView as Ledger } from './domain/ledger.ts'

type Range = ReturnType<typeof periodRange>
export function Metrics({ data, l }: { data: Range; l: Ledger }) {
  const { t, number, percent } = useLocale()
  const { money, invoices } = l
  const open = invoices.filter((i) => i.balance > 0 && i.status !== 'Review')
  const margin = data.earned ? Math.round((1000 * data.profit) / data.earned) / 10 : null
  const cards = [
    [
      TrendingUp,
      t(data.profit < 0 ? 'Net loss' : 'Net profit'),
      data.profit,
      margin !== null ? t('Margin') + ' · ' + percent(margin / 100, 1) : t('Cash basis'),
      'primary',
    ],
    [
      ArrowDownLeft,
      t('Revenue'),
      data.earned,
      t('Payments received') + ' · ' + number(data.revenue.length),
      'green',
    ],
    [
      ArrowUpRight,
      t('Expenses'),
      data.spent,
      t('Transactions') + ' · ' + number(data.expenses.length),
      'red',
    ],
    [
      Clock3,
      t('Outstanding'),
      l.outstanding,
      t('Open invoices') + ' · ' + number(open.length) + ' · ' + t('All time'),
      'gold',
    ],
  ] as const
  return (
    <section className="metrics">
      {cards.map(([Icon, title, amount, detail, color]) => (
        <div className={'card metric ' + color} key={title}>
          {color === 'primary' && (
            <svg aria-hidden="true" viewBox="0 0 300 170" preserveAspectRatio="none" className="waves">
              {Array.from({ length: 29 }, (_, i) => (
                <path
                  key={i}
                  d={`M${40 + i * 4} 190 Q 180 ${80 + i * 4} 230 ${105 + i * 1.8} T 323 ${-30 + i * 6}`}
                />
              ))}
            </svg>
          )}
          <div className="row">
            <span className="symbol">
              <Icon size={18} />
            </span>
            {title}
          </div>
          <strong className={money(amount).length > 12 ? 'smaller' : ''}>{money(amount)}</strong>
          <small>{detail}</small>
        </div>
      ))}
    </section>
  )
}
const palette = ['#7054ed', '#20b7a0', '#ffad56', '#6798fb', '#ed799b', '#9aabc1']
export function Charts({ data, l }: { data: Range; l: Ledger }) {
  const { t, percent, categoryLabel } = useLocale()
  const { money, currency } = l
  const groups = groupExpenses(data)
  if (groups.length > 6) groups.push([t('Remaining'), groups.splice(5).reduce((s, g) => s + g[1], 0)])
  let offset = 0
  return (
    <section className="charts">
      <article className="card chart">
        <div className="between chart-title">
          <h2>{t('Revenue vs expenses')}</h2>
          <div className="row key">
            <span>
              <i />
              {t('Revenue')}
            </span>
            <span>
              <i />
              {t('Expenses')}
            </span>
          </div>
        </div>
        <Plot data={data} money={money} unit={scale(currency)} />
      </article>
      <article className="card donut-card">
        <h2>{t('Expense breakdown')}</h2>
        {!data.spent ? (
          <div className="empty">{t('No expenses in this period')}</div>
        ) : (
          <div className="breakdown">
            <div className="donut">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                {groups.map(([name, amount], i) => {
                  const start = offset,
                    pct = (100 * amount) / data.spent
                  offset += pct
                  return (
                    <circle
                      key={name}
                      cx="60"
                      cy="60"
                      r="50"
                      pathLength={100}
                      stroke={palette[i]}
                      strokeWidth="16"
                      fill="none"
                      strokeDasharray={Math.max(pct - (groups.length > 1 ? 0.55 : 0), 0.15) + ' 100'}
                      strokeDashoffset={-start}
                      transform="rotate(-90 60 60)"
                    />
                  )
                })}
              </svg>
              <div>
                <small>{t('Total')}</small>
                <b>{money(data.spent)}</b>
              </div>
            </div>
            <div className="categories">
              {groups.map(([name, amount], i) => (
                <div className="between" key={name} title={money(amount)}>
                  <span>
                    <i style={{ backgroundColor: palette[i] }} />
                    {categoryLabel(name)}
                  </span>
                  <b>{percent(amount / data.spent)}</b>
                </div>
              ))}
            </div>
          </div>
        )}
      </article>
    </section>
  )
}

function Plot({ data, money, unit }: { data: Range; money: Ledger['money']; unit: number }) {
  const { t, number } = useLocale()
  const [hover, setHover] = useState<number | null>(null)
  const { buckets } = data
  const max = Math.max(unit, ...buckets.map((b) => Math.max(b.spent, b.earned)))
  const step = 10 ** Math.floor(Math.log10(max / 4))
  const top = Math.ceil(max / (4 * step)) * 4 * step
  const x = (i: number) => (buckets.length === 1 ? 300 : (600 * i) / (buckets.length - 1))
  const y = (v: number) => 194 - (v / top) * 187
  const tick = (n: number) => number(n / unit, { notation: 'compact', maximumSignificantDigits: 3 })
  const active = hover === null ? null : buckets[hover]
  return (
    <div className="plot">
      <div className="axis">
        {[4, 3, 2, 1, 0].map((v) => (
          <span key={v}>{tick((top * v) / 4)}</span>
        ))}
      </div>
      <div className="graph" onMouseLeave={() => setHover(null)}>
        <svg
          viewBox="0 0 600 200"
          preserveAspectRatio="none"
          role="img"
          aria-label={t('Revenue vs expenses')}
        >
          {[4, 3, 2, 1, 0].map((v) => (
            <path
              key={v}
              d={'M0 ' + y((top * v) / 4) + ' h600'}
              stroke="#e4e6ef"
              strokeDasharray="4 4"
            />
          ))}
          {(['earned', 'spent'] as const).map((k, j) => {
            const color = j ? '#ff925f' : '#7251ef'
            let d = 'M' + x(0) + ' ' + y(buckets[0][k])
            for (let i = 1; i < buckets.length; i++) {
              const mid = (x(i) + x(i - 1)) / 2
              d += ` C ${mid} ${y(buckets[i - 1][k])}, ${mid} ${y(buckets[i][k])}, ${x(i)} ${y(buckets[i][k])}`
            }
            return (
              <g key={k}>
                <defs>
                  <linearGradient id={k} x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor={color} stopOpacity=".18" />
                    <stop offset="100%" stopColor={color} stopOpacity=".01" />
                  </linearGradient>
                </defs>
                <path d={d + ' V194 H0 Z'} fill={'url(#' + k + ')'} />
                <path
                  d={d}
                  stroke={color}
                  strokeWidth="2.8"
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                />
                {buckets.map((b, i) => (
                  <circle
                    key={b.key}
                    r={hover === i ? 6 : buckets.length > 12 ? 2 : 4.5}
                    cx={x(i)}
                    cy={y(b[k])}
                    fill={color}
                    stroke="white"
                    strokeWidth="2"
                  />
                ))}
              </g>
            )
          })}
        </svg>
        {buckets.map((b, i) => (
          <button
            key={b.key}
            className="tick"
            style={{ left: x(i) / 6 + '%', width: Math.min(100 / buckets.length, 16) + '%' }}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onMouseEnter={() => setHover(i)}
            onClick={() => setHover(i)}
            aria-label={[b.title, t('Revenue'), money(b.earned), t('Expenses'), money(b.spent)].join(
              ' ',
            )}
          >
            {i % Math.ceil(buckets.length / 7) === 0 ? b.label : ''}
          </button>
        ))}
        {active && (
          <div className="tooltip" style={{ left: Math.max(26, Math.min(74, x(hover!) / 6)) + '%' }}>
            {active.title}
            <br />
            {t('Revenue')} {money(active.earned)}
            <br />
            {t('Expenses')} {money(active.spent)}
          </div>
        )}
      </div>
    </div>
  )
}
