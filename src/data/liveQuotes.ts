import type { ActivoTipo } from '../types/portfolio'

export type Quote = {
  symbol: string
  price: number
  currency: string
  changePct: number
  source: 'live' | 'simulated'
  updatedAt: number
}

/** Mapea símbolos internos a tickers Yahoo / Binance / FX. */
export function toMarketSymbol(
  symbol: string,
  tipo: ActivoTipo,
): { kind: 'yahoo' | 'binance' | 'fx' | 'cash'; id: string } {
  const s = symbol.trim().toUpperCase()

  if (
    tipo === 'crypto' ||
    ['BTC', 'ETH', 'SOL', 'ADA', 'XRP', 'BNB', 'DOGE', 'AVAX', 'DOT', 'LINK'].includes(
      s,
    )
  ) {
    const map: Record<string, string> = {
      BTC: 'BTCUSDT',
      ETH: 'ETHUSDT',
      SOL: 'SOLUSDT',
      ADA: 'ADAUSDT',
      XRP: 'XRPUSDT',
      BNB: 'BNBUSDT',
      DOGE: 'DOGEUSDT',
      AVAX: 'AVAXUSDT',
      DOT: 'DOTUSDT',
      LINK: 'LINKUSDT',
    }
    return { kind: 'binance', id: map[s] ?? `${s}USDT` }
  }

  if (tipo === 'divisa') {
    if (s === 'EUR') return { kind: 'cash', id: 'EUR' }
    return { kind: 'fx', id: s }
  }

  return { kind: 'yahoo', id: symbol.trim() }
}

async function fetchBinance(id: string): Promise<number | null> {
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/price?symbol=${encodeURIComponent(id)}`,
    )
    if (!res.ok) return null
    const data = (await res.json()) as { price?: string }
    const n = Number(data.price)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

async function fetchFxToEur(code: string): Promise<number | null> {
  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?from=${encodeURIComponent(code)}&to=EUR`,
    )
    if (!res.ok) return null
    const data = (await res.json()) as { rates?: { EUR?: number } }
    const n = data.rates?.EUR
    return n && Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

async function fetchYahoo(
  symbol: string,
): Promise<{ price: number; currency: string } | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1m&range=1d`
    const res = await fetch(url)
    if (!res.ok) return null
    const data = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number; currency?: string }
        }>
      }
    }
    const meta = data.chart?.result?.[0]?.meta
    const price = meta?.regularMarketPrice
    if (!price || !Number.isFinite(price)) return null
    return { price, currency: meta?.currency ?? 'USD' }
  } catch {
    return null
  }
}

function tickSimulate(prev: number): number {
  const delta = (Math.random() - 0.5) * 0.0016
  return Math.max(prev * (1 + delta), 0.00000001)
}

export async function resolveQuote(input: {
  symbol: string
  tipo: ActivoTipo
  seedPrice?: number
  prev?: Quote
  /** Si false, no llama a Yahoo (usa simulación / caché). */
  allowHeavyFetch?: boolean
}): Promise<Quote> {
  const { symbol, tipo, seedPrice, prev, allowHeavyFetch = true } = input
  const market = toMarketSymbol(symbol, tipo)
  const now = Date.now()

  if (market.kind === 'binance') {
    const price = await fetchBinance(market.id)
    if (price != null) {
      return {
        symbol,
        price,
        currency: 'USD',
        changePct: 0,
        source: 'live',
        updatedAt: now,
      }
    }
  }

  if (market.kind === 'fx' && allowHeavyFetch) {
    const price = await fetchFxToEur(market.id)
    if (price != null) {
      return {
        symbol,
        price,
        currency: 'EUR',
        changePct: 0,
        source: 'live',
        updatedAt: now,
      }
    }
  }

  if (market.kind === 'cash') {
    return {
      symbol,
      price: 1,
      currency: 'EUR',
      changePct: 0,
      source: 'live',
      updatedAt: now,
    }
  }

  if (market.kind === 'yahoo' && allowHeavyFetch) {
    const y = await fetchYahoo(market.id)
    if (y) {
      return {
        symbol,
        price: y.price,
        currency: y.currency,
        changePct: 0,
        source: 'live',
        updatedAt: now,
      }
    }
  }

  const base =
    prev?.price ??
    seedPrice ??
    (tipo === 'crypto' ? 100 : tipo === 'divisa' ? 1 : 100)
  const price = tickSimulate(base)
  return {
    symbol,
    price,
    currency: prev?.currency ?? (tipo === 'divisa' ? 'EUR' : 'USD'),
    changePct: 0,
    source: prev?.source === 'live' ? 'live' : 'simulated',
    updatedAt: now,
  }
}
