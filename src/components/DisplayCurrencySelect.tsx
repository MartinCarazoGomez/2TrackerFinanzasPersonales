import { useMemo } from 'react'
import { usePreferences } from '../context/PreferencesContext'
import { POPULAR_CURRENCIES, listCurrencies } from '../lib/currencies'
import './DisplayCurrencySelect.css'

type Props = {
  className?: string
  id?: string
}

/** Selector compacto de cabecera; escribe la misma preferencia que Ajustes. */
export function DisplayCurrencySelect({ className, id = 'display-currency' }: Props) {
  const { currency, setCurrency } = usePreferences()
  const options = useMemo(() => {
    const known = new Set(listCurrencies().map((item) => item.code))
    const codes = POPULAR_CURRENCIES.filter((code) => known.has(code))
    if (known.has(currency) && !codes.includes(currency as (typeof POPULAR_CURRENCIES)[number])) {
      return [currency, ...codes]
    }
    return [...codes]
  }, [currency])

  return (
    <label className={`display-fx${className ? ` ${className}` : ''}`}>
      <span className="display-fx__label">Divisa</span>
      <select
        id={id}
        className="display-fx__select"
        value={currency}
        aria-label="Divisa de valoración"
        onChange={(e) => setCurrency(e.target.value)}
      >
        {options.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
    </label>
  )
}
