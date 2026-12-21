import { POPULAR_CURRENCIES } from './currencies'

const CACHE_TTL_MS = 60_000

type RatesCache = {
  base: string
  rates: Record<string, number>
  fetchedAt: number
}

const caches = new Map<string, RatesCache>()
const inflight = new Map<string, Promise<RatesCache>>()

function staticRates(base: string): Record<string, number> {
  if (base === 'EUR') {
    return { EUR: 1, USD: 1.08, GBP: 0.86, CHF: 0.96, JPY: 163, MXN: 18.5 }
  }
  if (base === 'USD') {
    return { USD: 1, EUR: 0.92, GBP: 0.79, CHF: 0.89, JPY: 151, MXN: 17.1 }
  }
  return { [base]: 1 }
}

async function fetchFrankfurter(base: string): Promise<Record<string, number> | null> {
  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?from=${encodeURIComponent(base)}`,
    )
    if (!res.ok) return null
    const data = (await res.json()) as { rates?: Record<string, number> }
    return { ...(data.rates ?? {}), [base]: 1 }
  } catch {
    return null
  }
}

/** Cubre divisas que el BCE no publica (peso argentino, dirham, etc.). */
async function fetchBroadRates(base: string): Promise<Record<string, number> | null> {
  try {
    const code = base.toLowerCase()
    const res = await fetch(
      `https://latest.currency-api.pages.dev/v1/currencies/${code}.min.json`,
    )
    if (!res.ok) return null
    const data = (await res.json()) as Record<string, Record<string, number>>
    const raw = data[code]
    if (!raw) return null
    const rates: Record<string, number> = { [base]: 1 }
    for (const [key, value] of Object.entries(raw)) {
      if (typeof value === 'number' && Number.isFinite(value)) {
        rates[key.toUpperCase()] = value
      }
    }
    return rates
  } catch {
    return null
  }
}

async function loadRates(base: string): Promise<RatesCache> {
  const frank = await fetchFrankfurter(base)
  const rates = frank ?? (await fetchBroadRates(base)) ?? staticRates(base)
  return { base, rates, fetchedAt: Date.now() }
}

/** Tipos de cambio respecto a `base` (1 base = rates[X] unidades de X). */
export async function getRates(base: string): Promise<RatesCache> {
  const b = base.toUpperCase()
  const hit = caches.get(b)
  if (hit && Date.now() - hit.fetchedAt < CACHE_TTL_MS) return hit

  const pending = inflight.get(b)
  if (pending) return pending

  const promise = loadRates(b)
    .then((value) => {
      caches.set(b, value)
      return value
    })
    .finally(() => {
      inflight.delete(b)
    })
  inflight.set(b, promise)
  return promise
}

/** Hay un cambio usable desde euros hacia `currency`. */
export function ratesCover(
  currency: string,
  rates: Record<string, number>,
  ratesBase: string,
): boolean {
  if (currency === 'EUR') return typeof rates.EUR === 'number'
  const eur = rates.EUR
  const dest = rates[currency]
  if (typeof eur !== 'number' || typeof dest !== 'number') return false
  if (eur === dest) return false
  if (ratesBase === currency && eur === 1) return false
  return true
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

/** Divisas que Patrimonio acepta al leer la preferencia guardada. */
export const DISPLAY_CURRENCIES = POPULAR_CURRENCIES

export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number]
