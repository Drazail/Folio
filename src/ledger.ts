// Public, deterministic ledger API for clients and tests.
export * from './domain/ledger.ts'
export * from './domain/money.ts'
export * from './domain/reports.ts'
export * from './domain/entries.ts'
export * from './domain/codec.ts'
export * from './domain/locale.ts'
export * from './domain/drafts.ts'

// The synchronous library includes every dictionary. The browser loads one at a time.
import { createLocale, type Language, type Messages } from './domain/locale.ts'
import en from './locales/en.json' with { type: 'json' }
import fa from './locales/fa.json' with { type: 'json' }
import es from './locales/es.json' with { type: 'json' }
import zh from './locales/zh.json' with { type: 'json' }
import ko from './locales/ko.json' with { type: 'json' }
import de from './locales/de.json' with { type: 'json' }
import fr from './locales/fr.json' with { type: 'json' }
import pt from './locales/pt.json' with { type: 'json' }
import ar from './locales/ar.json' with { type: 'json' }

export const translations: Record<Language, Messages> = { en, fa, es, zh, ko, de, fr, pt, ar }
export function localize(language: Language) {
  return createLocale(language, translations[language])
}
