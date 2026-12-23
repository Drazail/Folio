import { Check } from 'lucide-react'
import { Welcome } from './Welcome'
import { lazy, Suspense } from 'react'
import { useFolio, useLedger } from './app/hooks.ts'

const Dashboard = lazy(() =>
  import('./Dashboard').then(({ Dashboard }) => ({ default: Dashboard })),
)
const DialogHost = lazy(() =>
  import('./Dialog').then(({ DialogHost }) => ({ default: DialogHost })),
)

export function App() {
  const l = useLedger()
  const dialog = useFolio((s) => Boolean(s.modal || s.menu))
  const notice = useFolio((s) => s.notice)
  return (
    <>
      {l ? (
        <Suspense fallback={<progress />}>
          <Dashboard l={l} />
        </Suspense>
      ) : (
        <Welcome />
      )}
      {dialog && (
        <Suspense fallback={<progress />}>
          <DialogHost l={l} />
        </Suspense>
      )}
      {notice && (
        <div role="status" className="toast">
          <Check size={17} />
          {notice}
        </div>
      )}
    </>
  )
}
