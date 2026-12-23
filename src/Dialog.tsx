import { useRef, useEffect } from 'react'
import { ArrowDownLeft, ArrowUpRight, FileText, Wallet, Users, ChevronRight, X } from 'lucide-react'
import { useFolio, useLocale } from './app/hooks.ts'
import { labels, titles, type FormKind, type Dialog } from './app/navigation.ts'
import type { Ledger } from './domain/ledger.ts'
import { PreferencesPanel } from './Preferences'
import { Workspace, GoogleForm, GitHubForm, SheetSetup } from './Workspace'
import { Details } from './Details'
import { Editor } from './Forms'

const actions = {
  revenue: ArrowDownLeft,
  expense: ArrowUpRight,
  invoice: FileText,
  payment: Wallet,
  customer: Users,
}

function Content({ modal, l }: { modal: Dialog; l?: Ledger }) {
  const { action, id, edit } = modal
  const { t } = useLocale(),
    open = useFolio((s) => s.open),
    lock = useFolio((s) => s.lock)
  const ready = useFolio((s) => s.ready),
    connect = useFolio((s) => s.connect),
    connectRepository = useFolio((s) => s.connectRepository),
    fail = useFolio((s) => s.fail)
  const conn = useFolio((s) => s.conn),
    practice = useFolio((s) => s.practice),
    sync = useFolio((s) => s.sync),
    save = useFolio((s) => s.save)
  switch (action) {
    case 'preferences':
      return <PreferencesPanel />
    case 'github':
      return <GitHubForm connect={connectRepository} clearError={() => fail('')} />
    case 'google':
      return <GoogleForm ready={ready} connect={connect} open={open} />
    case 'business':
      return <SheetSetup connect={connect} />
    case 'menu':
      return (
        <>
          {(Object.keys(actions) as FormKind[]).map((k) => {
            const Icon = actions[k]
            return (
              <button key={k} className="menu-item" onClick={() => open(k)}>
                <Icon size={19} />
                {t(labels[k])}
                <ChevronRight size={16} />
              </button>
            )
          })}
        </>
      )
  }
  if (!l) return null
  if (action === 'workspace')
    return (
      <Workspace
        l={l}
        conn={conn}
        open={open}
        sync={() => sync()}
        disconnect={() => lock(false)}
        reset={() => {
          if (confirm(t('resetConfirm'))) practice(true)
        }}
      />
    )
  if (action in labels) {
    const original = edit ? l.editTarget(edit) : undefined
    if (edit && original?.kind !== action)
      return <p>{t(action === 'customer' ? 'versionConflict' : 'editError')}</p>
    return (
      <Editor
        key={edit || action}
        kind={action as FormKind}
        original={original}
        l={l}
        open={open}
        id={id}
        save={save}
        fail={fail}
      />
    )
  }
  return <Details l={l} id={id} action={action} open={open} save={save} />
}
export function DialogHost({ l }: { l?: Ledger }) {
  const { t } = useLocale(),
    modal = useFolio((s) => s.modal),
    busy = useFolio((s) => s.busy),
    error = useFolio((s) => s.error),
    close = useFolio((s) => s.close),
    menu = useFolio((s) => s.menu)
  const focusRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (error && modal)
      focusRef.current?.querySelector('[role=alert]')?.scrollIntoView({ block: 'nearest' })
  }, [error, modal])

  useEffect(() => {
    if (!modal && !menu) return
    const original = document.activeElement as HTMLElement | null
    const dlg = focusRef.current
    dlg?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        close()
      }
      if (e.key === 'Tab' && dlg) {
        const nodes = dlg.querySelectorAll<HTMLElement>(
          'button:enabled,input:enabled,select:enabled,textarea:enabled,a[href]',
        )
        const first = nodes[0],
          last = nodes[nodes.length - 1]
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dlg)) {
          e.preventDefault()
          last?.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      original?.focus()
    }
  }, [modal, menu, busy])

  if (!modal) return null
  const { action } = modal
  const title = t(modal.edit ? (action === 'customer' ? 'Edit customer' : 'Edit') : titles[action])
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.currentTarget === e.target && !busy) close()
      }}
    >
      <div
        role="dialog"
        tabIndex={-1}
        ref={focusRef}
        aria-modal="true"
        aria-label={title}
        className={'dialog ' + action}
      >
        <div className="between dialog-title">
          <h2>{title}</h2>
          <button aria-label={t('Close')} disabled={busy} onClick={close}>
            <X size={21} />
          </button>
        </div>
        <fieldset disabled={busy}>
          <Content l={l} modal={modal} />
        </fieldset>
        {busy && <p role="status">{t('connecting')}</p>}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
