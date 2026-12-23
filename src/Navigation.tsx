import { useFolio, useLocale } from './app/hooks.ts'
import type { Ledger } from './domain/ledger.ts'
import {
  AlignLeft,
  Languages,
  LockKeyhole,
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronsUpDown,
  ChevronRight,
  FolderGit2,
  Cloud,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Plus,
  RefreshCw,
  Settings2,
  Users,
} from 'lucide-react'
import { languages } from './domain/locale.ts'
import { periods } from './domain/reports.ts'
import { titles, type Page } from './app/navigation.ts'
import { symbol } from './domain/money.ts'
import { Brand } from './Welcome'
const navigation = {
  Overview: LayoutGrid,
  Transactions: ArrowLeftRight,
  Invoices: FileText,
  Customers: Users,
  'Profit & loss': BarChart3,
}

function useNav() {
  const open = useFolio((s) => s.open),
    conn = useFolio((s) => s.conn),
    prefs = useFolio((s) => s.prefs),
    page = useFolio((s) => s.page),
    lock = useFolio((s) => s.lock)
  const github = conn?.provider === 'github'
  const ProviderIcon = github ? FolderGit2 : conn ? FileSpreadsheet : Cloud
  return { open, conn, prefs, page, lock, github, ProviderIcon }
}
export function Navigation({ l }: { l: Ledger }) {
  const { t } = useLocale(),
    go = useFolio((s) => s.go)
  const { open, conn, prefs, page, lock, github, ProviderIcon } = useNav()
  return (
    <>
      <Brand />
      <button className="workspace" onClick={() => open('workspace')}>
        <span className="avatar">
          {l.business.name
            .split(/\s+/)
            .slice(0, 2)
            .map((n) => n[0])
            .join('')
            .toUpperCase()}
        </span>
        <span>
          {l.business.name}
          <small>{github ? 'GitHub' : conn ? t('Google Sheets') : t('Demo workspace')}</small>
        </span>
        <ChevronsUpDown size={16} />
      </button>
      <nav>
        {(Object.keys(navigation) as Page[]).map((p) => {
          const Icon = navigation[p]
          return (
            <button key={p} onClick={() => go(p)} className={page === p ? 'active' : ''}>
              <Icon size={19} />
              {t(p)}
            </button>
          )
        })}
      </nav>
      <div className="side-bottom">
        <button onClick={() => lock(!!conn)}>
          <LockKeyhole size={18} />
          {t(conn ? 'Lock workspace' : 'Sign out')}
        </button>
        <button
          className="language-switch"
          aria-label={t('Preferences')}
          title={t('Preferences')}
          onClick={() => open('preferences')}
        >
          <Languages size={19} />
          <span>
            {languages[prefs.language][0]}
            <small dir="ltr">{prefs.zone.replaceAll('_', ' ')}</small>
          </span>
          <ChevronRight size={15} />
        </button>
        <button onClick={() => open('workspace')}>
          <Settings2 size={18} />
          {t('Workspace settings')}
        </button>
        <button
          className={'storage-button ' + (github ? 'github' : conn ? 'sheets' : '')}
          onClick={() => open('workspace')}
        >
          <ProviderIcon size={20} />
          {t(github ? 'GitHub connected' : conn ? 'Sheet connected' : 'Connect storage')}
          <ChevronRight size={15} />
        </button>
      </div>
    </>
  )
}
export function Header({ l, currency }: { l: Ledger; currency: string }) {
  const ui = useLocale(),
    { t } = ui
  const { open, conn, prefs, page, lock, ProviderIcon } = useNav()
  const filter = useFolio((s) => s.filter),
    showMenu = useFolio((s) => s.showMenu),
    period = useFolio((s) => s.period),
    setPeriod = useFolio((s) => s.setPeriod),
    busy = useFolio((s) => s.busy),
    sync = useFolio((s) => s.sync)
  const overview = page === 'Overview',
    report = page === 'Profit & loss'
  const add = page === 'Customers' ? 'customer' : page === 'Invoices' ? 'invoice' : 'menu'

  return (
    <>
      {' '}
      <div className="mobile between">
        <button aria-label={t('Open menu')} onClick={() => showMenu(true)}>
          <AlignLeft />
        </button>
        <b>Folio</b>
        <button
          aria-label={t('Preferences')}
          title={t('Preferences')}
          onClick={() => open('preferences')}
        >
          <Languages size={19} />
          <small>{prefs.language.toUpperCase()}</small>
        </button>
        <button aria-label={t('Workspace')} onClick={() => open('workspace')}>
          {!conn && <small>{t('Demo')}</small>}
          <ProviderIcon size={20} />
        </button>
      </div>
      <header className="between">
        <h1>{t(page)}</h1>
        <div className="row controls">
          {page !== 'Customers' && l.codes.length > 1 && (
            <select
              className="code-filter"
              aria-label={t('Currency')}
              value={currency}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">{t('All currencies')}</option>
              {l.codes.map((c) => (
                <option key={c} value={c}>
                  {c} · {symbol(c, ui)}
                </option>
              ))}
            </select>
          )}
          {(overview || report) && (
            <div className="period">
              <CalendarDays size={16} />
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as typeof period)}
                aria-label={t('Reporting period')}
              >
                {periods.map((p) => (
                  <option key={p} value={p}>
                    {t(p)}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </div>
          )}
          <button className="btn main" onClick={() => open(add)}>
            <Plus size={18} />
            {t(titles[add])}
          </button>
        </div>
      </header>
      {conn && (
        <div className="sync">
          <button onClick={() => sync()} disabled={busy}>
            <RefreshCw size={14} />
            {t('Refresh workspace')}
          </button>{' '}
          · {l.business.name}{' '}
          <button onClick={() => lock()}>
            <LockKeyhole size={14} />
            {t('Lock workspace')}
          </button>
        </div>
      )}
    </>
  )
}
