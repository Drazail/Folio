import { issue } from '../domain/locale.ts'
import { decode, header, row } from '../domain/codec.ts'
import { validEntry, type Entry } from '../domain/entries.ts'

export type Connection = { token: string; id: string }
async function api(
  token: string,
  path: string,
  body?: object,
  base = 'https://sheets.googleapis.com/v4/spreadsheets',
) {
  const response = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(25000),
  })
  if (!response.ok) {
    if (response.status === 401) throw issue('expired')
    if (response.status === 403) throw issue('googleAuth')
    if (response.status === 400 || response.status === 404) throw issue('sheetError')
    throw issue('httpError', { provider: 'Google Sheets', code: response.status })
  }
  return response.json()
}
export async function createSheet(token: string, business: Entry) {
  if (business.kind !== 'business' || !validEntry(business)) throw issue('businessError')
  const rows = [header, row(business)].map((values) => ({
    values: values.map((stringValue) => ({ userEnteredValue: { stringValue } })),
  }))
  const result = await api(token, '', {
    properties: { title: 'Folio · ' + business.name },
    sheets: [
      {
        properties: { title: 'Folio', gridProperties: { frozenRowCount: 1 } },
        data: [{ rowData: rows }],
      },
    ],
  })
  const c = { token, id: result.spreadsheetId as string }
  await verifySheet(c)
  return c
}
const path = (id: string) => '/' + encodeURIComponent(id) + '/values/Folio!A:M'
// Check sharing on every read, including the preflight read before a write.
export async function verifySheet(c: Connection) {
  const base = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(c.id)
  const file = await api(
    c.token,
    '?fields=capabilities(canEdit),trashed&supportsAllDrives=true',
    undefined,
    base,
  )
  if (!file.capabilities?.canEdit || file.trashed) throw issue('googleAuth')
  let cursor = ''
  do {
    const query = new URLSearchParams({
      fields: 'nextPageToken,permissions(type)',
      supportsAllDrives: 'true',
      includePermissionsForView: 'published',
    })
    if (cursor) query.set('pageToken', cursor)
    const page = await api(c.token, '/permissions?' + query, undefined, base)
    if (
      !Array.isArray(page.permissions) ||
      !page.permissions.length ||
      page.permissions.some((p: { type: string }) => p.type !== 'user')
    )
      throw issue('restricted')
    cursor = page.nextPageToken
  } while (cursor)
}
export async function readSheet(c: Connection): Promise<Entry[]> {
  await verifySheet(c)
  const data = await api(c.token, path(c.id) + '?valueRenderOption=UNFORMATTED_VALUE')
  return decode(data.values)
}
export async function append(c: Connection, e: Entry) {
  await api(c.token, path(c.id) + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', {
    values: [row(e)],
  })
}
