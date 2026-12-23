import { useFolio, useLocale } from './app/hooks.ts'
import { CurrencyPicker } from './CurrencyPicker'
import { timeouts } from './domain/session.ts'
import { useState, type FormEvent } from 'react'
import {
  BookLock,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FolderGit2,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { entry, type Entry } from './domain/entries.ts'
import type { Ledger } from './domain/ledger.ts'
import type { Connection } from './providers/storage.ts'
import type { Open } from './app/navigation.ts'
import { configured } from './google.ts'

function BusinessFields() {
  const { t } = useLocale()
  const [currency, setCurrency] = useState('USD')
  return (
    <>
      <label>
        {t('Business name')}
        <input name="name" required maxLength={80} pattern=".*\S.*" />
      </label>
      <CurrencyPicker value={currency} onChange={setCurrency} defaultLabel />
      <label>
        {t('Contact details for invoices')}
        <textarea name="notes" maxLength={1200} />
      </label>
    </>
  )
}
function businessDetails(form: FormData, date: string) {
  return entry('business', String(form.get('name')).trim(), {
    date,
    id: crypto.randomUUID(),
    currency: String(form.get('currency')),
    notes: String(form.get('notes')).trim(),
  })
}

export function GoogleForm({
  ready,
  connect,
  open,
}: {
  ready: boolean
  connect: (business?: Entry) => void
  open: Open
}) {
  const { t } = useLocale()
  return (
    <>
      <p>{t('signIn')}</p>
      <p className="hint">{t('restricted')}</p>
      <button className="menu-item" disabled={!ready} onClick={() => connect()}>
        <FileSpreadsheet size={18} />
        {t(ready ? 'Open existing Sheet' : 'Loading Google…')}
        <ChevronRight size={16} />
      </button>
      <button className="menu-item" disabled={!ready} onClick={() => open('business')}>
        <Plus size={18} />
        {t('Create new Sheet')}
        <ChevronRight size={16} />
      </button>
    </>
  )
}

export function SheetSetup({ connect }: { connect: (business: Entry) => void }) {
  const { t } = useLocale(),
    today = useFolio((s) => s.today)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        connect(businessDetails(new FormData(e.currentTarget), today))
      }}
    >
      <BusinessFields />
      <p>{t('restricted')}</p>
      <button className="btn main">{t('Create Google Sheet')}</button>
    </form>
  )
}

export function GitHubForm({
  connect,
  clearError,
}: {
  connect: (repo: string, token: string, business?: Entry) => void
  clearError: () => void
}) {
  const { t } = useLocale(),
    today = useFolio((s) => s.today)
  const [create, setCreate] = useState(false)
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    connect(
      String(form.get('repo')),
      String(form.get('token')),
      create ? businessDetails(form, today) : undefined,
    )
  }
  return (
    <form onSubmit={submit} autoComplete="off">
      <div className="mode-switch">
        {[t('Open existing'), t('Set up new')].map((name, index) => (
          <button
            type="button"
            key={name}
            aria-pressed={create === !!index}
            onClick={() => {
              setCreate(!!index)
              clearError()
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {create ? (
        <p>
          <a className="link" href="https://github.com/new" target="_blank" rel="noreferrer">
            {t('createRepo')} <ExternalLink size={12} />
          </a>{' '}
          {t('repoHint')}
        </p>
      ) : (
        <p>{t('openRepoHint')}</p>
      )}
      <label>
        {t('Private repository')}
        <input
          required
          name="repo"
          dir="ltr"
          placeholder="owner/repository"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          maxLength={240}
        />
      </label>
      <label>
        {t('Personal access token')}
        <input
          type="password"
          required
          name="token"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          placeholder="github_pat_…"
        />
      </label>
      <p className="token-help">
        <a
          className="link"
          href="https://github.com/settings/personal-access-tokens/new"
          target="_blank"
          rel="noreferrer"
        >
          {t('newToken')} <ExternalLink size={12} />
        </a>{' '}
        {t('tokenHelp')}
      </p>
      {create && <BusinessFields />}
      <div className="hint">
        <BookLock size={17} />
        <span>
          {create ? t('initHint') + ' ' : ''}
          {t('tokenHint')}
        </span>
      </div>
      <button className="btn main">
        <FolderGit2 size={17} />
        {t(create ? 'Initialize workspace' : 'Open workspace')}
      </button>
    </form>
  )
}

export function Workspace({
  conn,
  l,
  open,
  sync,
  disconnect,
  reset,
}: {
  conn?: Connection
  l: Ledger
  open: Open
  sync: () => void
  disconnect: () => void
  reset: () => void
}) {
  const { t, number } = useLocale(),
    idle = useFolio((s) => s.idle),
    setIdle = useFolio((s) => s.setIdle),
    lock = useFolio((s) => s.lock)
  const gh = conn?.provider === 'github'
  return (
    <>
      <h3>
        {l.business.name} · {l.business.currency}
      </h3>
      {conn ? (
        <>
          <label>
            {t('Idle')}
            <select value={idle} onChange={(e) => setIdle(Number(e.target.value))}>
              {timeouts.map((n) => (
                <option value={n} key={n}>
                  {n ? t('minutes', { n: number(n) }) : t('Never')}
                </option>
              ))}
            </select>
          </label>
          <p className="hint">{t('privacy')}</p>
          {gh ? (
            <>
              <p>
                <b>{conn.repo}</b> · {conn.branch}
              </p>
              <p>{t('shareRepo')}</p>
              <a
                className="btn"
                href={'https://github.com/' + conn.repo}
                target="_blank"
                rel="noreferrer"
              >
                {t('Open repository')} <ExternalLink size={15} />
              </a>
            </>
          ) : (
            <>
              <p>{t('shareSheet')}</p>
              <a
                className="btn"
                href={'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(conn.id) + '/edit'}
                target="_blank"
                rel="noreferrer"
              >
                {t('Open Sheet to share')} <ExternalLink size={15} />
              </a>
            </>
          )}
          <button className="menu-item" onClick={sync}>
            <RefreshCw size={16} />
            {t('Refresh workspace')}
          </button>
          <button className="menu-item" onClick={() => lock()}>
            {t('Lock workspace')}
          </button>
          <button className="menu-item" onClick={disconnect}>
            {t('Sign out')}
          </button>
        </>
      ) : (
        <>
          <p>{t('demoHint')}</p>
          <button className="menu-item" onClick={disconnect}>
            {t('Sign out')}
          </button>
          <button className="link" onClick={reset}>
            {t('Reset demo')}
          </button>
        </>
      )}
      <hr />
      <h3>{t(conn ? 'Switch workspace' : 'Connect a workspace')}</h3>
      <button className="menu-item provider" onClick={() => open('github')}>
        <FolderGit2 size={20} />
        <span>
          GitHub<small>{t('gitChoice')}</small>
        </span>
        <ChevronRight size={16} />
      </button>
      <button className="menu-item provider" disabled={!configured} onClick={() => open('google')}>
        <FileSpreadsheet size={20} />
        <span>
          {t('Google Sheets')}
          <small>{t(configured ? 'sheetChoice' : 'sheetSetup')}</small>
        </span>
        {configured && <ChevronRight size={16} />}
      </button>
    </>
  )
}
