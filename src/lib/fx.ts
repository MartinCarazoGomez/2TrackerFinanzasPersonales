const CACHE_TTL_MS = 60_000

type RatesCache = {
  base: string
  rates: Record<string, number>
  fetchedAt: number
}

let cache: RatesCache | null = null
let inflight: Promise<RatesCache> | null = null

/** Tipos de cambio respecto a `base` (1 base = rates[X] unidades de X). */
export async function getRates(base: string): Promise<RatesCache> {
  const b = base.toUpperCase()
  if (cache && cache.base === b && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return cache
  }
  if (inflight) return inflight

  inflight = (async () => {
    try {
      const res = await fetch(
        `https://api.frankfurter.app/latest?from=${encodeURIComponent(b)}`,
      )
      if (!res.ok) throw new Error('fx')
      const data = (await res.json()) as { rates?: Record<string, number> }
      const rates = { ...(data.rates ?? {}), [b]: 1 }
      cache = { base: b, rates, fetchedAt: Date.now() }
      return cache
    } catch {
      // Fallback estático razonable si no hay red
      const fallback: Record<string, number> =
        b === 'EUR'
          ? { EUR: 1, USD: 1.08, GBP: 0.86, CHF: 0.96, JPY: 163, MXN: 18.5 }
          : b === 'USD'
            ? { USD: 1, EUR: 0.92, GBP: 0.79, CHF: 0.89, JPY: 151, MXN: 17.1 }
            : { [b]: 1, EUR: 1, USD: 1.08 }
      cache = { base: b, rates: fallback, fetchedAt: Date.now() }
      return cache
    } finally {
      inflight = null
    }
  })()

  return inflight
}

/**
 * Convierte `amount` desde `from` hacia `to`.
 * rates están en base `to`: amount_to = amount_from / rates[from] * rates[to]
 * Con Frankfurter from=to: rates[X] = cuántas X por 1 `to`.
 * Así: amount_in_to = amount_in_from / rates[from]
 */
export function convertAmount(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>,
  ratesBase: string,
): number {
  const f = from.toUpperCase()
  const t = to.toUpperCase()
  if (f === t) return amount
  if (ratesBase.toUpperCase() !== t) {
    // Si la caché no está en la divisa destino, aproximamos vía cross
    const rFrom = rates[f]
    const rTo = rates[t]
    if (rFrom && rTo) return (amount / rFrom) * rTo
    return amount
  }
  const rFrom = rates[f]
  if (!rFrom) return amount
  return amount / rFrom
}

export const DISPLAY_CURRENCIES = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'JPY',
  'MXN',
  'CAD',
  'AUD',
] as const

export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number]
