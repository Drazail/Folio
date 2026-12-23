import { Printer, Wallet, ArrowRight } from 'lucide-react'
import { entry, type Entry } from './domain/entries.ts'
import { formatter } from './domain/money.ts'
import { customerTotals, type Ledger } from './domain/ledger.ts'
import { useFolio, useLocale } from './app/hooks.ts'
import type { Open, Action, FormKind } from './app/navigation.ts'
type Save = (e: Entry) => Promise<void>
export function Details({
  action,
  l,
  id,
  open,
  save,
}: {
  action: Action
  l: Ledger
  id: string
  open: Open
  save: Save
}) {
  const ui = useLocale(),
    { t, number, dateLabel, categoryLabel } = ui
  const today = useFolio((s) => s.today)
  const inv = l.invoices.find((i) => i.id === id)
  const e = inv || l.transactions.find((t) => t.id === id)
  if (action === 'profile') {
    const c = l.customerVersion(id)
    if (!c) return <p>{t('unavailable')}</p>
    const invoices = l.invoices.filter((i) => i.customer === id)
    return (
      <>
        <h2>{c.name}</h2>
        <p className="notes">{c.notes}</p>
        {customerTotals(l, id).map((r) => (
          <p key={r.currency}>
            <b>{r.currency}</b> · {t('Received')} {formatter(r.currency, ui)(r.received)} ·{' '}
            {t('Outstanding')} {formatter(r.currency, ui)(r.outstanding)}
          </p>
        ))}
        {invoices.map((i) => (
          <button className="menu-item" key={i.id} onClick={() => open('view', i.id)}>
            {i.name} · {formatter(i.currency, ui)(i.amount)} · {t(i.status)}
            <ArrowRight size={16} />
          </button>
        ))}
        <div className="actions">
          <button className="btn" onClick={() => open('customer', id, c.id)}>
            {t('Edit customer')}
          </button>
          <button className="btn main" onClick={() => open('invoice', id)}>
            {t('New invoice')}
          </button>
        </div>
      </>
    )
  }
  if (!e) return <p>{t('unavailable')}</p>
  const money = formatter(e.currency, ui)
  const edit = (
    <button className="btn" onClick={() => open(e.kind as FormKind, e.ref, e.id)}>
      {t('Edit')}
    </button>
  )
  if (action === 'void')
    return (
      <>
        <p>{t('voidConfirm', { name: e.name, amount: money(e.amount) })}</p>
        <button
          className="btn danger"
          onClick={() =>
            save(entry('void', e.name, { ref: id, id: crypto.randomUUID(), currency: '', date: today }))
          }
        >
          {t('Confirm void')}
        </button>
      </>
    )
  const c = l.customer(e.customer)
  if (!inv)
    return (
      <>
        <h2>
          {e.name} · {money(e.amount)} {e.currency}
        </h2>
        <p>
          {categoryLabel(e.category)} · {dateLabel(e.date)}
        </p>
        <p>{c?.name}</p>
        <p className="notes">{e.notes}</p>
        {e.ref && (
          <button className="link" onClick={() => open('view', e.ref)}>
            {t('View invoice')} <ArrowRight size={16} />
          </button>
        )}
        <div className="actions">
          {edit}
          <button className="danger btn" onClick={() => open('void', id)}>
            {t('Void transaction')}
          </button>
        </div>
      </>
    )
  return (
    <div className="receipt">
      {inv.status === 'Review' && <p className="error">{t('voidRace')}</p>}
      <div className="between">
        <h2>
          {t('Invoice')} <bdi>{inv.name}</bdi>
        </h2>
        <span className={'badge ' + inv.status}>{t(inv.status)}</span>
      </div>
      <div className="fields">
        <div>
          <small>{t('From')}</small>
          <b>{l.business.name}</b>
          <p className="notes">{l.business.notes}</p>
        </div>
        <div>
          <small>{t('Bill to')}</small>
          <b>{c?.name}</b>
          <p className="notes">{c?.notes}</p>
        </div>
      </div>
      <div className="between">
        <span>
          {t('Issued')} {dateLabel(inv.date)}
        </span>
        <span>
          {t('Due')} {dateLabel(inv.due)}
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th>{t('Item')}</th>
            <th>{t('Qty')}</th>
            <th>{t('Rate')}</th>
            <th>{t('Total')}</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((item, i) => (
            <tr key={i}>
              <td>{item.description}</td>
              <td>{number(item.qty)}</td>
              <td>{money(item.price)}</td>
              <td>{money(item.qty * item.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="between">
        <b>
          {t('Total')} ({inv.currency})
        </b>
        <b>{money(inv.amount)}</b>
      </div>
      {inv.payments.map((p) => (
        <button key={p.id} className="between payment" onClick={() => open('transaction', p.id)}>
          <span>
            {t('Paid on')} {dateLabel(p.date)}
          </span>
          <span>{money(p.amount)}</span>
        </button>
      ))}
      <div className="between balance">
        <b>{t(inv.balance < 0 ? 'Credit' : 'Balance due')}</b>
        <b>{money(Math.abs(inv.balance))}</b>
      </div>
      <p className="notes">{inv.notes}</p>
      <div className="actions">
        {!inv.paid && edit}
        {!inv.paid && (
          <button className="link danger" onClick={() => open('void', id)}>
            {t('Void')}
          </button>
        )}
        <button className="btn" onClick={() => window.print()}>
          <Printer size={16} />
          {t('Print / PDF')}
        </button>
        {inv.balance > 0 && inv.status !== 'Review' && (
          <button className="btn main" onClick={() => open('payment', id)}>
            <Wallet size={16} />
            {t('Record payment')}
          </button>
        )}
      </div>
    </div>
  )
}
