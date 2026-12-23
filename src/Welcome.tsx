import {
  LockKeyhole,
  Languages,
  FolderGit2,
  FileSpreadsheet,
  ChevronRight,
  ArrowRight,
} from 'lucide-react'
import { languages } from './domain/locale.ts'
import { useFolio, useLocale } from './app/hooks.ts'
import { configured } from './google.ts'

export function Brand() {
  return (
    <div className="brand">
      <svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
        <path d="M3 9a6 6 0 0 1 6-6h21l-5 8H3zM3 14h20l-5 8H3zM3 25h10l-3 5H3z" />
      </svg>
      Folio
    </div>
  )
}
export function Welcome() {
  const { t } = useLocale(),
    open = useFolio((s) => s.open),
    prefs = useFolio((s) => s.prefs),
    practice = useFolio((s) => s.practice),
    locked = useFolio((s) => s.locked),
    error = useFolio((s) => (!s.modal ? s.error : ''))
  return (
    <div className="welcome">
      <div className="welcome-top between">
        <Brand />
        <button className="btn" onClick={() => open('preferences')}>
          <Languages size={18} />
          {languages[prefs.language][0]}
        </button>
      </div>
      <section className="welcome-card card">
        <div className="welcome-art" aria-hidden="true">
          <svg viewBox="0 0 400 120" preserveAspectRatio="none">
            {Array.from({ length: 20 }, (_, i) => (
              <path
                key={i}
                stroke="white"
                opacity=".22"
                fill="none"
                d={`M-10 ${25 + i * 4} Q100 ${160 - i * 2} 210 ${72 + i * 4} T420 ${12 + i * 5}`}
              />
            ))}
          </svg>
          <span>
            <LockKeyhole size={30} />
          </span>
        </div>
        <div className="welcome-content">
          <h1>{t('Welcome')}</h1>
          <p>{t(locked ? 'Locked' : 'welcomeHint')}</p>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="btn choice" onClick={() => open('github')}>
            <FolderGit2 />
            <span>
              GitHub<small>{t('gitChoice')}</small>
            </span>
            <ChevronRight size={18} />
          </button>
          <button className="btn choice" disabled={!configured} onClick={() => open('google')}>
            <FileSpreadsheet />
            <span>
              {t('Google Sheets')}
              <small>{t(configured ? 'sheetChoice' : 'sheetSetup')}</small>
            </span>
            {configured && <ChevronRight size={18} />}
          </button>
          <button className="link demo-link" onClick={() => practice()}>
            {t('Try demo')}
            <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </div>
  )
}
