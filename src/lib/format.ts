export const HIDDEN_MONEY = '••••'

const ZERO_DECIMALS = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'ISK',
  'JPY',
  'KMF',
  'KRW',
  'PYG',
  'RWF',
  'UGX',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
])

const THREE_DECIMALS = new Set([
  'BHD',
  'IQD',
  'JOD',
  'KWD',
  'LYD',
  'OMR',
  'TND',
])

const formatters = new Map<string, Intl.NumberFormat>()

const dateFmt = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'short',
})

function fractionDigits(currency: string, cents: boolean): number {
  if (ZERO_DECIMALS.has(currency)) return 0
  if (!cents) return 0
  if (THREE_DECIMALS.has(currency)) return 3
  return 2
}

export function formatMoney(
  amount: number,
  options?: { currency?: string; cents?: boolean },
): string {
  const currency = (options?.currency || 'EUR').toUpperCase()
  const digits = fractionDigits(currency, options?.cents !== false)
  const key = `${currency}:${digits}`
  let fmt = formatters.get(key)
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
    } catch {
      return `${amount.toLocaleString('es-ES', { maximumFractionDigits: digits })} ${currency}`
    }
    formatters.set(key, fmt)
  }
  return fmt.format(amount)
}

export function currencySymbol(code: string): string {
  try {
    const parts = new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: code.toUpperCase(),
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0)
    return parts.find((part) => part.type === 'currency')?.value ?? code
  } catch {
    return code
  }
}

export function formatFecha(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  return dateFmt.format(new Date(y, m - 1, d))
}

export function todayISO(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
