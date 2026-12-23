import { issue, type Locale } from '../domain/locale.ts'
import { append, readSheet, type Connection as Sheet } from './google.ts'
import {
  commitGitHub,
  readGitHub,
  UnconfirmedSave,
  VersionConflict,
  type GitHubConnection,
} from './github.ts'
import { checkWrite } from '../domain/ledger.ts'
import type { Entry } from '../domain/entries.ts'
import { row } from '../domain/codec.ts'

export type Connection = GitHubConnection | (Sheet & { provider: 'google'; bookId: string })

async function latest(conn: Connection) {
  if (conn.provider === 'github') return readGitHub(conn)
  const events = await readSheet(conn)
  if (events[0].id !== conn.bookId) throw issue('replaced')
  return { events, sha: '' }
}
export async function readBook(conn: Connection) {
  return (await latest(conn)).events
}

export async function saveEntry(
  conn: Connection,
  draft: Entry,
  previous: Entry | null,
  today: string,
  ui: Locale,
  signal: AbortSignal,
) {
  for (let attempt = 0; ; attempt++) {
    const { events, sha } = await latest(conn)
    signal.throwIfAborted()
    // A lost response is not proof of a failed write. Reuse its ID for an unchanged retry.
    const candidate = previous ?? draft
    const existing = events.find((e) => e.id === candidate.id)
    if (existing) {
      if (JSON.stringify(row(existing)) !== JSON.stringify(row(candidate))) throw issue('conflict')
      return { events, entry: existing, alreadySaved: true }
    }
    if (previous && JSON.stringify(row({ ...draft, id: previous.id })) !== JSON.stringify(row(previous)))
      throw issue('unconfirmed')
    checkWrite(events, candidate, today, ui)
    const next = [...events, candidate]
    if (conn.provider === 'github') {
      try {
        await commitGitHub(conn, next, sha)
      } catch (e) {
        if (e instanceof VersionConflict && attempt < 2) continue
        throw e
      }
    } else {
      try {
        await append(conn, candidate)
      } catch (e) {
        if (
          !(e instanceof TypeError || e instanceof DOMException) &&
          e instanceof Error &&
          'code' in e &&
          e.code !== 'httpError'
        )
          throw e
        throw new UnconfirmedSave('unconfirmed')
      }
    }
    return { events: next, entry: candidate, alreadySaved: false }
  }
}
