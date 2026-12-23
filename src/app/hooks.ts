import { createContext, useContext, useMemo } from 'react'
import { useStore } from 'zustand'
import type { Folio, FolioStore } from './store.ts'
import { ledger } from '../domain/ledger.ts'
import { localizeDemo } from '../demo.ts'

export const StoreContext = createContext<FolioStore | null>(null)
export function useFolio<T>(select: (s: Folio) => T) {
  const store = useContext(StoreContext)
  if (!store) throw Error('Missing Folio provider')
  return useStore(store, select)
}
export const useLocale = () => useFolio((s) => s.ui)
export function useLedger() {
  const events = useFolio((s) => s.events),
    demo = useFolio((s) => !s.conn)
  const today = useFolio((s) => s.today),
    ui = useLocale()
  return useMemo(
    () => (events.length ? ledger(demo ? localizeDemo(events, ui.t) : events, today, ui) : undefined),
    [events, demo, today, ui],
  )
}
