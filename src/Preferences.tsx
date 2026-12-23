import { Globe2, Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import { languages, type Language } from './domain/locale.ts'
import { useFolio, useLocale } from './app/hooks.ts'

// Keep clock updates independent of the selects. Activity can fire between input and change.
function TimePreview({ zone }: { zone: string }) {
  const { locale } = useLocale()
  const [instant, setInstant] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setInstant(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    calendar: 'gregory',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'longOffset',
  }).format(instant)
  return (
    <div className="hint" aria-live="polite">
      <Globe2 size={18} />
      {time}
    </div>
  )
}

export function PreferencesPanel() {
  const { t } = useLocale(),
    prefs = useFolio((s) => s.prefs),
    change = useFolio((s) => s.change),
    close = useFolio((s) => s.close)
  const zones = Array.from(new Set(['UTC', ...Intl.supportedValuesOf('timeZone'), prefs.zone])).sort()
  return (
    <div className="preference-fields">
      <label>
        {t('Language')}
        <select
          value={prefs.language}
          onChange={(e) => change({ ...prefs, language: e.target.value as Language })}
        >
          {Object.entries(languages).map(([key, [name, code]]) => (
            <option key={key} value={key} lang={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Time zone')}
        <select
          dir="ltr"
          value={prefs.zone}
          onChange={(e) => change({ ...prefs, zone: e.target.value })}
        >
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </label>
      <TimePreview zone={prefs.zone} />
      <p>{t('LocalHint')}</p>
      <div className="between">
        <button className="link" onClick={() => change()}>
          {t('Automatic')}
        </button>
        <button className="btn main" onClick={close}>
          <Check size={17} />
          {t('Done')}
        </button>
      </div>
    </div>
  )
}
