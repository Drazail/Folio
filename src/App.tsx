import { Check } from 'lucide-react'
import { Welcome } from './Welcome'
import { Dashboard } from './Dashboard'
import { DialogHost } from './Dialog'
import { useFolio, useLedger } from './app/hooks.ts'

export function App() {
  const l = useLedger()
  const notice = useFolio((s) => s.notice)
  return (
    <>
      {l ? <Dashboard l={l} /> : <Welcome />}
      <DialogHost l={l} />
      {notice && (
        <div role="status" className="toast">
          <Check size={17} />
          {notice}
        </div>
      )}
    </>
  )
}
