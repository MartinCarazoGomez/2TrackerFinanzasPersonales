const EXCLUDED = new Set([
  'XXX',
  'XTS',
  'XAU',
  'XAG',
  'XPD',
  'XPT',
  'XDR',
  'XBA',
  'XBB',
  'XBC',
  'XBD',
  'XSU',
  'XUA',
])

/** Atajos en Ajustes. El buscador cubre el resto de códigos ISO. */
export const POPULAR_CURRENCIES = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'JPY',
  'MXN',
  'CAD',
  'AUD',
  'CNY',
  'BRL',
  'ARS',
  'SEK',
  'NOK',
  'PLN',
  'TRY',
  'INR',
] as const

export type CurrencyOption = {
  code: string
  name: string
}

let catalog: CurrencyOption[] | null = null

function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase('es') + value.slice(1)
}

export function listCurrencies(): CurrencyOption[] {
  if (catalog) return catalog
  let codes: string[] = []
  try {
    codes = Intl.supportedValuesOf('currency')
  } catch {
    codes = [...POPULAR_CURRENCIES]
  }
  const names = new Intl.DisplayNames('es', { type: 'currency' })
  catalog = codes
    .filter((code) => !EXCLUDED.has(code))
    .map((code) => ({
      code,
      name: capitalize(names.of(code) ?? code),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  return catalog
}

export function isCurrencyCode(code: string): boolean {
  const normalized = code.toUpperCase()
  if (!/^[A-Z]{3}$/.test(normalized)) return false
  return listCurrencies().some((item) => item.code === normalized)
}

export function currencyName(code: string): string {
  return listCurrencies().find((item) => item.code === code.toUpperCase())?.name ?? code
}
