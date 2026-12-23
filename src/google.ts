import { issue } from './domain/locale.ts'

const clientId = import.meta.env?.VITE_GOOGLE_CLIENT_ID
const project = import.meta.env?.VITE_GOOGLE_APP_ID
const key = import.meta.env?.VITE_GOOGLE_PICKER_KEY
export const configured = Boolean(clientId && project && key)

type Loader = {
  load: (
    name: string,
    config: { callback: () => void; onerror: () => void; timeout: number; ontimeout: () => void },
  ) => void
}

export function prepareGoogle() {
  const load = (src: string) =>
    new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = src
      script.onload = () => resolve()
      script.onerror = () => reject(issue('googleLoad'))
      document.head.append(script)
    })
  if (typeof google !== 'undefined' && google.accounts && google.picker) return Promise.resolve()
  return Promise.all([
    load('https://accounts.google.com/gsi/client'),
    load('https://apis.google.com/js/api.js'),
  ]).then(
    () =>
      new Promise<void>((resolve, reject) => {
        const fail = () => reject(issue('googleLoad'))
        const { gapi } = window as Window & typeof globalThis & { gapi: Loader }
        gapi.load('picker', { callback: resolve, onerror: fail, timeout: 15000, ontimeout: fail })
      }),
  )
}
export function authorize() {
  return new Promise<string>((resolve, reject) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/drive.file',
        include_granted_scopes: false,
        callback: (r) => (r.access_token ? resolve(r.access_token) : reject(issue('googleAuth'))),
        error_callback: () => reject(issue('blocked')),
      })
      .requestAccessToken({ prompt: 'select_account' })
  })
}
export async function pickSheet(
  token: string,
  t: import('./domain/locale.ts').Translate,
  signal: AbortSignal,
) {
  const p = google.picker
  const id = await new Promise<string>((resolve, reject) => {
    const shared = new p.DocsView(p.ViewId.SPREADSHEETS).setOwnedByMe(false)
    shared.setLabel(t('Shared with me'))
    const picker = new p.PickerBuilder()
      .setAppId(project)
      .setDeveloperKey(key)
      .setOAuthToken(token)
      .addView(new p.DocsView(p.ViewId.SPREADSHEETS))
      .addView(shared)
      .setTitle(t('Open a Folio spreadsheet'))
      .setCallback((data) => {
        if (data.action !== p.Action.PICKED && data.action !== p.Action.CANCEL) return
        signal.removeEventListener('abort', cancel)
        picker.dispose()
        if (data.action === p.Action.PICKED && data.docs?.length) resolve(data.docs[0].id)
        else reject(issue('noSheet'))
      })
      .build()
    function cancel() {
      picker.dispose()
      reject(signal.reason)
    }
    signal.addEventListener('abort', cancel, { once: true })
    picker.setVisible(true)
  })
  return { id, token }
}
