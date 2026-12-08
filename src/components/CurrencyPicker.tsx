import { useMemo } from 'react'
import { listCurrencies } from '../lib/currencies'
import './CurrencyPicker.css'

type Props = {
  value: string
  onChange: (code: string) => void
}

export function CurrencyPicker({ value, onChange }: Props) {
  const catalog = useMemo(() => listCurrencies(), [])

  return (
    <select
      className="currency-select"
      aria-label="Divisa de preferencia"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {catalog.map((item) => (
        <option key={item.code} value={item.code}>
          {item.name} ({item.code})
        </option>
      ))}
    </select>
  )
}
