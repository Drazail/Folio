import { issue, type Locale } from './locale.ts'

export const currencies = [...Intl.supportedValuesOf('currency'), 'IRT'].sort()
export function scale(currency: string) {
  if (!currencies.includes(currency)) throw issue('entryError')
  return currency === 'IRT'
    ? 1
    : 10 **
        (new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
          .maximumFractionDigits ?? 2)
}
export function currencyName(currency: string, ui: Locale) {
  return currency === 'IRT'
    ? ui.t('Toman')
    : new Intl.DisplayNames(ui.locale, { type: 'currency' }).of(currency)
}
export function symbol(currency: string, ui: Locale) {
  return currency === 'IRT'
    ? ui.t('Toman')
    : new Intl.NumberFormat(ui.locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
        .formatToParts(0)
        .find((p) => p.type === 'currency')!.value
}
export function formatter(currency: string, ui: Locale) {
  const unit = scale(currency)
  if (currency === 'IRT') return (amount: number) => ui.number(amount) + ' ' + ui.t('Toman')
  const fmt = new Intl.NumberFormat(ui.locale, { style: 'currency', currency })
  return (amount: number) => fmt.format(amount / unit)
}
export function editableAmount(amount: number, currency: string, ui: Locale) {
  const unit = scale(currency)
  return ui.number(amount / unit, { useGrouping: false, maximumFractionDigits: Math.log10(unit) })
}
export function parseAmount(input: string, currency: string, ui: Locale) {
  const normalized = ui.normalizeNumber(input)
  const [whole, fraction = ''] = normalized.split('.')
  const places = Math.log10(scale(currency))
  const value = Number(whole + fraction.padEnd(places, '0'))
  if (
    !/^\d+(\.\d+)?$/.test(normalized) ||
    fraction.length > places ||
    !Number.isSafeInteger(value) ||
    value <= 0
  )
    throw issue('amountError', { currency, places: ui.number(places) })
  return value
}
export function currencyOrder(recent: string[], query: string, ui: Locale) {
  const term = query.trim().toLocaleLowerCase(ui.locale)
  return [...new Set([...recent, ...currencies])].filter(
    (code) =>
      !term ||
      [code, currencyName(code, ui), symbol(code, ui)].some((label) =>
        label?.toLocaleLowerCase(ui.locale).includes(term),
      ),
  )
}
