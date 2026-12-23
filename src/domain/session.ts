export const timeouts = [5, 15, 30, 60, 0] as const
export function timeout(value: unknown) {
  return timeouts.find((n) => n === value) ?? 15
}
export function expired(last: number, now: number, minutes: number) {
  return minutes > 0 && now - last >= minutes * 60000
}
export function lostAccess(e: unknown) {
  return (
    e instanceof Error &&
    'code' in e &&
    [
      'expired',
      'googleAuth',
      'restricted',
      'tokenError',
      'repoAccess',
      'gitAccess',
      'repoWrite',
      'privateRepo',
      'replaced',
      'sheetError',
      'noFile',
      'invalidFile',
    ].includes(String(e.code))
  )
}
