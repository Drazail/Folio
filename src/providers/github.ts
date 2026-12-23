import { issue } from '../domain/locale.ts'
import { decodeBook } from '../domain/codec.ts'
import { validEntry, type Entry } from '../domain/entries.ts'

type Access = { repo: string; token: string }
export type GitHubConnection = Access & {
  provider: 'github'
  repoId: number
  branch: string
  bookId: string
}

const file = '/contents/folio.json'
const limit = 5 * 1024 * 1024
export function repositoryName(input: string) {
  const repo = input
    .trim()
    .replace(/^https:\/\/github\.com\//i, '')
    .replace(/\/$/, '')
    .replace(/\.git$/i, '')
  if (!/^[a-z\d][a-z\d-]*\/[a-z\d._-]+$/i.test(repo) || /^\.+$/.test(repo.split('/')[1]))
    throw issue('repoName')
  return repo
}

async function request(c: Access, path: string, body?: object) {
  return fetch('https://api.github.com/repos/' + c.repo + path, {
    method: body ? 'PUT' : 'GET',
    headers: {
      Accept:
        !body && path.startsWith(file)
          ? 'application/vnd.github.object+json'
          : 'application/vnd.github+json',
      Authorization: 'Bearer ' + c.token,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(25000),
    body: body ? JSON.stringify(body) : undefined,
  })
}

function failure(res: Response): Error {
  if (res.status === 401) return issue('tokenError')
  if (res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0') return issue('rateLimit')
  if (res.status === 403) return issue('gitAccess')
  if (res.status === 404) return issue('repoAccess')
  if (res.status === 422) return issue('gitAccess')
  return issue('httpError', { provider: 'GitHub', code: res.status })
}

async function verify(c: Access) {
  const res = await request(c, '')
  if (!res.ok) throw failure(res)
  const meta = await res.json()
  if (meta.private !== true || meta.visibility !== 'private') throw issue('privateRepo')
  if (meta.archived || meta.disabled || meta.permissions?.push === false) throw issue('repoWrite')
  if (
    !Number.isSafeInteger(meta.id) ||
    !meta.default_branch ||
    meta.full_name?.toLowerCase() !== c.repo.toLowerCase()
  )
    throw issue('repoAccess')
  return { repoId: meta.id as number, branch: meta.default_branch as string }
}

function serialize(entries: Entry[]) {
  // One entry per line keeps commit diffs readable without parsing individual files.
  const content =
    '{"version":2,"entries":[\n' + entries.map((e) => JSON.stringify(e)).join(',\n') + '\n]}\n'
  const bytes = new TextEncoder().encode(content)
  if (bytes.length > limit) throw issue('largeFile')
  let data = ''
  for (let i = 0; i < bytes.length; i += 8192)
    data += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(data)
}

function parse(content: string): Entry[] {
  try {
    const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0))
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    return decodeBook(data)
  } catch {
    throw issue('invalidFile')
  }
}

async function contents(c: Access, branch: string) {
  return request(c, file + '?ref=' + encodeURIComponent(branch))
}
async function snapshot(c: Access, res: Response) {
  if (res.status === 404) throw issue('noFile')
  if (!res.ok) throw failure(res)
  const info = await res.json()
  if (info.type !== 'file' || !/^[0-9a-f]{40,64}$/i.test(info.sha)) throw issue('invalidFile')
  if (info.size > limit) throw issue('largeFile')
  let blob = info
  // Above 1 MB the Contents API returns metadata only. Fetch the exact immutable version.
  if (info.encoding === 'none') {
    const result = await request(c, '/git/blobs/' + info.sha)
    if (!result.ok) throw failure(result)
    blob = await result.json()
  }
  if (blob.encoding !== 'base64' || blob.sha !== info.sha) throw issue('invalidFile')
  return { events: parse(blob.content), sha: info.sha as string }
}

export async function connectGitHub(
  input: string,
  token: string,
  business?: Entry,
  signal?: AbortSignal,
) {
  const access = { repo: repositoryName(input), token: token.trim() }
  if (!access.token || /\s/.test(access.token)) throw issue('tokenError')
  if (globalThis.isSecureContext === false) throw issue('httpsOnly')
  const meta = await verify(access)
  const res = await contents(access, meta.branch)
  signal?.throwIfAborted()
  let events: Entry[]
  if (business) {
    if (!validEntry(business) || business.kind !== 'business') throw issue('businessError')
    if (res.ok) throw issue('alreadyExists')
    if (res.status !== 404) throw failure(res)
    events = [business]
    // No SHA on creation. GitHub will reject this if someone else created the file first.
    const created = await request(access, file, {
      message: 'Initialize Folio workspace',
      content: serialize(events),
      branch: meta.branch,
    }).catch(() => {
      throw issue('uncertainCreate')
    })
    if (!created.ok) throw failure(created)
  } else {
    events = (await snapshot(access, res)).events
  }
  const connection: GitHubConnection = { provider: 'github', ...access, ...meta, bookId: events[0].id }
  return { connection, events }
}

export async function readGitHub(c: GitHubConnection) {
  const meta = await verify(c)
  if (meta.repoId !== c.repoId || meta.branch !== c.branch) throw issue('replaced')
  const current = await snapshot(c, await contents(c, c.branch))
  if (current.events[0].id !== c.bookId) throw issue('replaced')
  return current
}

export class VersionConflict extends Error {
  readonly code = 'versionConflict'
}
export class UnconfirmedSave extends Error {
  readonly code = 'unconfirmed'
}

export async function commitGitHub(c: GitHubConnection, entries: Entry[], sha: string) {
  const content = serialize(entries)
  const res = await request(c, file, {
    branch: c.branch,
    sha,
    message: 'Update Folio ledger',
    content,
  }).catch(() => {
    throw new UnconfirmedSave('network')
  })
  if (res.status === 409) throw new VersionConflict('versionConflict')
  if (res.status >= 500) throw new UnconfirmedSave('network')
  if (!res.ok) throw failure(res)
}
