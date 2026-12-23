import en from '../locales/en.json' with { type: 'json' }
import fa from '../locales/fa.json' with { type: 'json' }
import es from '../locales/es.json' with { type: 'json' }
import zh from '../locales/zh.json' with { type: 'json' }
import ko from '../locales/ko.json' with { type: 'json' }
import de from '../locales/de.json' with { type: 'json' }
import fr from '../locales/fr.json' with { type: 'json' }
import pt from '../locales/pt.json' with { type: 'json' }
import ar from '../locales/ar.json' with { type: 'json' }

export const languages = {
  en: ['English', 'en-US'],
  fa: ['فارسی', 'fa-IR'],
  es: ['Español', 'es-ES'],
  zh: ['中文（简体）', 'zh-CN'],
  ko: ['한국어', 'ko-KR'],
  de: ['Deutsch', 'de-DE'],
  fr: ['Français', 'fr-FR'],
  pt: ['Português (Brasil)', 'pt-BR'],
  ar: ['العربية', 'ar-EG'],
} as const
export type Language = keyof typeof languages
export type Message = keyof typeof en
export const translations: Record<Language, typeof en> = { en, fa, es, zh, ko, de, fr, pt, ar }
export type Preferences = { language: Language; zone: string }

export function preferences(language: string, zone: string, fallbackZone = 'UTC'): Preferences {
  const key = language.toLowerCase().split('-')[0]
  const lang = Object.hasOwn(languages, key) ? (key as Language) : 'en'
  try {
    if (zone && !/^[+-]/.test(zone)) {
      new Intl.DateTimeFormat('en', { timeZone: zone })
      return { language: lang, zone }
    }
  } catch {
    /* Invalid browser setting */
  }
  return { language: lang, zone: fallbackZone }
}
function calendarClock(timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    calendar: 'gregory',
    numberingSystem: 'latn',
  })
}

export function day(instant: Date, zone: string) {
  const parts = calendarClock(zone).formatToParts(instant)
  return ['year', 'month', 'day'].map((type) => parts.find((p) => p.type === type)!.value).join('-')
}
export function asDate(s: string) {
  return new Date(s + 'T12:00:00Z')
}
export function calendarDay(y: number, m: number, d: number) {
  return new Date(Date.UTC(y, m, d, 12)).toISOString().slice(0, 10)
}
export function addDays(s: string, count: number) {
  const d = asDate(s)
  return calendarDay(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + count)
}
export const expenseCategories = [
  'Rent',
  'Software',
  'Marketing',
  'Supplies',
  'Travel',
  'Payroll',
  'Utilities',
  'Other',
] as const
export const revenueCategories = ['Services', 'Products', 'Other'] as const
const categories = [...expenseCategories, ...revenueCategories, 'Invoice payment'] as const

export function localize(language: Language) {
  const locale = languages[language][1]
  function t(key: Message, values: Record<string, string | number> = {}) {
    const template = translations[language][key] ?? en[key]
    return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name]))
  }
  function number(n: number, options?: Intl.NumberFormatOptions) {
    return new Intl.NumberFormat(locale, options).format(n)
  }
  const percent = (n: number, digits = 0) =>
    number(n, { style: 'percent', maximumFractionDigits: digits })
  function normalizeNumber(input: string) {
    const decimal = new Intl.NumberFormat(locale)
      .formatToParts(1.1)
      .find((p) => p.type === 'decimal')?.value
    let s = input
      .trim()
      .replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16))
      .replaceAll('٫', '.')
    if (decimal === ',') s = s.replaceAll(',', '.')
    return s
  }

  function dateLabel(
    s: string,
    options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' },
  ) {
    return asDate(s).toLocaleDateString(locale, { ...options, timeZone: 'UTC', calendar: 'gregory' })
  }

  function categoryLabel(value: string) {
    const category = categories.find((c) => c === value)
    return category ? t(category) : value
  }
  function categoryCode(value: string) {
    return categories.find((c) => t(c) === value) ?? value
  }
  return { locale, t, number, percent, normalizeNumber, dateLabel, categoryCode, categoryLabel }
}
export type Locale = ReturnType<typeof localize>
export type Translate = Locale['t']
export function issue(code: Message, params: Record<string, string | number> = {}) {
  return Object.assign(Error(localize('en').t(code, params)), { code, params })
}
export function explain(e: unknown, t: Translate) {
  if (e instanceof Error && 'code' in e && typeof e.code === 'string' && Object.hasOwn(en, e.code)) {
    return t(e.code as Message, 'params' in e ? (e.params as Record<string, string | number>) : {})
  }
  return t(e instanceof TypeError || e instanceof DOMException ? 'network' : 'failed')
}
