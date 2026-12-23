import { addDays, explain, expenseCategories, revenueCategories } from './domain/locale.ts'
import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { buildEntry } from './domain/drafts.ts'
import { invoiceItems, total, type Entry } from './domain/entries.ts'
import { editableAmount, formatter } from './domain/money.ts'
import type { Ledger } from './domain/ledger.ts'
import type { Open, FormKind } from './app/navigation.ts'
import { useFolio, useLocale } from './app/hooks.ts'
import { CurrencyPicker } from './CurrencyPicker'
type Save = (e: Entry) => Promise<void>
export function Editor({
  kind,
  original,
  l,
  id,
  save,
  fail,
  open,
}: {
  kind: FormKind
  original?: Entry
  l: Ledger
  id: string
  save: Save
  fail: (msg: string) => void
  open: Open
}) {
  const ui = useLocale(),
    { t, number, categoryLabel } = ui
  const today = useFolio((s) => s.today)
  const { customers } = l
  const blank = () => ({ description: '', qty: number(1), price: '' })
  const [lines, setLines] = useState(() =>
    original?.items.length
      ? original.items.map((it) => ({
          description: it.description,
          qty: number(it.qty, { useGrouping: false }),
          price: editableAmount(it.price, original.currency, ui),
        }))
      : [blank()],
  )
  const [bill, setBill] = useState(kind === 'payment' ? id : '')
  const invoice = l.invoices.find((i) => i.id === bill)
  const [chosen, setChosen] = useState(original?.currency || l.business.currency)
  const currency = invoice?.currency || chosen
  const money = formatter(currency, ui)
  const invoiceMode = kind === 'invoice',
    client = kind === 'customer',
    pay = kind === 'payment'
  const categories = kind === 'expense' ? expenseCategories : revenueCategories
  const [invoiceNumber] = useState(() => 'INV-' + crypto.randomUUID().slice(0, 6).toUpperCase())
  const items = () => invoiceItems(lines, currency, ui)
  const available = l.invoices.filter((i) =>
    original ? i.id === original.ref : i.balance > 0 && i.status !== 'Review',
  )
  let estimate = 0
  try {
    if (invoiceMode) estimate = total(items())
  } catch {
    /* Amounts are still being entered */
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const field = (key: string) => String(fields.get(key) || '').trim()
    try {
      void save(
        buildEntry(
          {
            kind,
            id: crypto.randomUUID(),
            date: field('date') || today,
            notes: field('notes'),
            currency,
            lines,
            name: field('name'),
            amount: field('amount'),
            customer: field('customer'),
            category: field('category'),
            due: field('due'),
            invoice,
            replaces: original?.id ?? '',
          },
          ui,
        ),
      )
    } catch (error) {
      fail(explain(error, t))
    }
  }
  if (invoiceMode && !customers.length)
    return (
      <>
        <p>{t('firstCustomer')}</p>
        <button className="btn main" onClick={() => open('customer')}>
          {t('New customer')}
        </button>
      </>
    )
  if (pay && !available.length) return <p>{t('noBills')}</p>
  return (
    <form onSubmit={submit}>
      {pay ? (
        <label>
          {t('Invoice')}
          <select value={bill} disabled={!!original} required onChange={(e) => setBill(e.target.value)}>
            <option value="">{t('Select an open invoice')}</option>
            {available.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} · {l.customer(i.customer)?.name} · {formatter(i.currency, ui)(i.balance)}{' '}
                {i.currency}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          {t(client ? 'Customer name' : invoiceMode ? 'Invoice number' : 'Description')}
          <input
            required
            name="name"
            maxLength={100}
            defaultValue={original?.name ?? (invoiceMode ? invoiceNumber : '')}
            placeholder={client ? t('Name or business') : invoiceMode ? '' : t('What for')}
          />
        </label>
      )}
      {(invoiceMode || kind === 'revenue') && (
        <label>
          {t('Customer')}
          {!invoiceMode ? ' (' + t('optional') + ')' : ''}
          <select name="customer" defaultValue={original?.customer ?? id} required={invoiceMode}>
            <option value="">{t('Select a customer')}</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!client && !pay && <CurrencyPicker recent={l.recent} value={currency} onChange={setChosen} />}
      {!client && (
        <div className="fields">
          {!invoiceMode && (
            <label>
              {t('Amount')} ({currency})
              <input
                key={bill}
                name="amount"
                aria-label={t('Amount') + ' (' + currency + ')'}
                placeholder={number(0)}
                defaultValue={
                  original
                    ? editableAmount(original.amount, currency, ui)
                    : invoice
                      ? editableAmount(invoice.balance, currency, ui)
                      : ''
                }
                required
                inputMode="decimal"
              />
            </label>
          )}
          <label>
            {t(invoiceMode ? 'Issue date' : 'Date')}
            <input
              type="date"
              name="date"
              required
              max={today}
              min={invoice?.date}
              defaultValue={original?.date ?? today}
            />
          </label>
          {invoiceMode && (
            <label>
              {t('Due date')}
              <input
                type="date"
                required
                name="due"
                defaultValue={original?.due ?? addDays(today, 14)}
              />
            </label>
          )}
        </div>
      )}
      {!client && !invoiceMode && !pay && (
        <label>
          {t('Category')}
          <input
            name="category"
            defaultValue={original ? categoryLabel(original.category) : undefined}
            list="categories"
            placeholder={t('Choose category')}
            maxLength={50}
            required
          />
          <datalist id="categories">
            {Array.from(
              new Set([
                ...categories.map(categoryLabel),
                ...l.transactions.filter((e) => e.kind === kind).map((e) => categoryLabel(e.category)),
              ]),
            ).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </datalist>
        </label>
      )}
      {invoiceMode && (
        <>
          <div className="line labels">
            <span>{t('Item')}</span>
            <span>{t('Qty')}</span>
            <span>
              {t('Rate')} ({currency})
            </span>
          </div>
          {lines.map((line, index) => (
            <div key={index} className="line">
              {(['description', 'qty', 'price'] as const).map((k) => (
                <input
                  key={k}
                  required
                  aria-label={
                    t(k === 'description' ? 'Item' : k === 'qty' ? 'Qty' : 'Rate') +
                    (k === 'price' ? ' (' + currency + ')' : '') +
                    ' ' +
                    number(index + 1)
                  }
                  inputMode={k === 'description' ? 'text' : 'decimal'}
                  placeholder={k === 'description' ? t('Service or product') : number(0)}
                  maxLength={120}
                  value={line[k]}
                  onChange={(e) =>
                    setLines(lines.map((it, i) => (index === i ? { ...it, [k]: e.target.value } : it)))
                  }
                />
              ))}
              <button
                type="button"
                aria-label={t('Remove item')}
                disabled={lines.length === 1}
                onClick={() => setLines(lines.filter((_, i) => i !== index))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <div className="between">
            <button type="button" className="link" onClick={() => setLines([...lines, blank()])}>
              <Plus size={15} />
              {t('Add item')}
            </button>
            <strong>{money(estimate)}</strong>
          </div>
        </>
      )}
      <label>
        {t(
          client
            ? 'Contact details and address'
            : invoiceMode
              ? 'Notes and payment instructions'
              : 'Notes',
        )}{' '}
        ({t('optional')})
        <textarea name="notes" defaultValue={original?.notes} rows={3} maxLength={1200} />
      </label>
      {kind === 'revenue' && (
        <p>
          {t('invoiceHint')}{' '}
          <button type="button" className="link" onClick={() => open('payment')}>
            {t('Record payment')}
          </button>
        </p>
      )}
      <button className="btn main">
        {t(
          original
            ? 'Save changes'
            : invoiceMode
              ? 'Issue invoice'
              : pay
                ? 'Record payment'
                : client
                  ? 'Save customer'
                  : kind === 'expense'
                    ? 'Save expense'
                    : 'Save revenue',
        )}
      </button>
    </form>
  )
}
