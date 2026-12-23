import { useState, useId, useMemo } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { currencyOrder, currencyName, symbol } from './domain/money.ts'
import { useLocale } from './app/hooks.ts'

export function CurrencyPicker({
  value,
  onChange,
  recent = [],
  defaultLabel = false,
}: {
  value: string
  onChange: (code: string) => void
  recent?: string[]
  defaultLabel?: boolean
}) {
  const ui = useLocale()
  const { t } = ui
  const [query, setQuery] = useState<string | null>(null)
  const id = useId()
  const options = useMemo(
    () => (query === null ? [] : currencyOrder(recent, query, ui)),
    [recent, query, ui],
  )
  function select(code: string) {
    onChange(code)
    setQuery(null)
  }
  return (
    <div
      className="currency-picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setQuery(null)
      }}
      onKeyDown={(e) => {
        if (query !== null && e.key === 'Escape') {
          e.stopPropagation()
          setQuery(null)
        }
      }}
    >
      <label id={id}>{t(defaultLabel ? 'Default currency' : 'Currency')}</label>
      <input type="hidden" name="currency" value={value} />
      <button
        className="currency-toggle"
        type="button"
        aria-labelledby={id + ' ' + id + '-value'}
        aria-expanded={query !== null}
        onClick={() => setQuery(query === null ? '' : null)}
      >
        <span id={id + '-value'}>
          <bdi>
            {value} · {symbol(value, ui)}
          </bdi>{' '}
          — {currencyName(value, ui)}
        </span>
        <ChevronDown size={16} />
      </button>
      {query !== null && (
        <div className="currency-options">
          <input
            autoFocus
            type="search"
            placeholder={t('Search')}
            aria-label={t('Search') + ' · ' + t('Currency')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (options.length) select(options[0])
              }
            }}
          />
          <div>
            {options.map((code) => (
              <button
                type="button"
                key={code}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => select(code)}
              >
                <bdi>
                  {code} · {symbol(code, ui)}
                </bdi>
                <span>{currencyName(code, ui)}</span>
                {code === value && <Check size={15} />}
              </button>
            ))}
            {!options.length && <p>{t('No matches')}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
