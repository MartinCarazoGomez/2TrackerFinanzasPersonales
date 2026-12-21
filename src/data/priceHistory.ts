import { APP_STORAGE_PREFIX } from '../lib/appName'
import { toMarketSymbol } from './liveQuotes'

/**
 * Cierres diarios para valorar la cartera.
 * La hoja solo tiene el precio de hoy; el histórico se pide aquí y se guarda
 * unos minutos para no repetir la descarga en cada sincronización.
 */

const CACHE_KEY = `${APP_STORAGE_PREFIX}-price-history`
const FRESH_MS = 10 * 60 * 1000
/** Yahoo no envía CORS. Estos proxies dejan leer el gráfico desde el navegador. */
const READ_PROXIES = ['https://proxy.corsfix.com/?', 'https://proxy.cors.dev/']
const FETCH_MS = 8000

const CRYPTO = new Set([
  'BTC',
  'ETH',
  'SOL',
  'ADA',
  'XRP',
  'BNB',
  'DOGE',
  'AVAX',
  'DOT',
  'LINK',
])

const MIC_SUFFIX: Record<string, string> = {
  AMS: 'AS',
  XAMS: 'AS',
  EPA: 'PA',
  XPAR: 'PA',
  LON: 'L',
  XLON: 'L',
  FRA: 'F',
  XFRA: 'F',
  ETR: 'DE',
  XETR: 'DE',
  MIL: 'MI',
  XMIL: 'MI',
  SWX: 'SW',
}

export type CloseSeries = {
  currency: string
  closes: Map<string, number>
}

type MemEntry = CloseSeries & { fetchedAt: number }

const seriesMem = new Map<string, MemEntry>()
const fxMem = new Map<string, MemEntry>()

type DiskShape = {
  series: Record<string, { currency: string; closes: [string, number][]; fetchedAt: number }>
  fx: Record<string, { currency: string; closes: [string, number][]; fetchedAt: number }>
}

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

function readDisk(): void {
  const store = storage()
  if (!store) return
  try {
    const raw = store.getItem(CACHE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as DiskShape
    for (const [key, value] of Object.entries(parsed.series ?? {})) {
      seriesMem.set(key, {
        currency: value.currency,
        closes: new Map(value.closes),
        fetchedAt: value.fetchedAt,
      })
    }
    for (const [key, value] of Object.entries(parsed.fx ?? {})) {
      fxMem.set(key, {
        currency: value.currency,
        closes: new Map(value.closes),
        fetchedAt: value.fetchedAt,
      })
    }
  } catch {
    /* caché ilegible */
  }
}

readDisk()

export function persistPriceCache(): void {
  const store = storage()
  if (!store) return
  const dump = (mem: Map<string, MemEntry>) => {
    const out: DiskShape['series'] = {}
    for (const [key, value] of mem) {
      out[key] = {
        currency: value.currency,
        closes: [...value.closes.entries()],
        fetchedAt: value.fetchedAt,
      }
    }
    return out
  }
  try {
    const payload: DiskShape = { series: dump(seriesMem), fx: dump(fxMem) }
    store.setItem(CACHE_KEY, JSON.stringify(payload))
  } catch {
    /* quota */
  }
}

export function marketForTicker(ticker: string): {
  kind: 'yahoo' | 'binance'
  id: string
} | null {
  const raw = ticker.trim()
  if (!raw) return null
  const upper = raw.toUpperCase()
  if (CRYPTO.has(upper)) {
    const market = toMarketSymbol(raw, 'crypto')
    if (market.kind === 'binance') return { kind: 'binance', id: market.id }
    return null
  }
  const yahoo = yahooSymbol(raw)
  return yahoo ? { kind: 'yahoo', id: yahoo } : null
}

function yahooSymbol(ticker: string): string | null {
  const raw = ticker.trim()
  const upper = raw.toUpperCase()
  if (/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(upper)) return null
  if (upper === 'BRK.B') return 'BRK-B'
  if (upper === 'BRK.A') return 'BRK-A'
  const colon = raw.indexOf(':')
  if (colon > 0) {
    const mic = upper.slice(0, colon)
    const sym = raw.slice(colon + 1).trim()
    const suffix = MIC_SUFFIX[mic]
    if (!suffix || !sym) return null
    return `${sym}.${suffix}`
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9.-]{0,20}$/.test(raw)) return null
  return raw
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function isoFromMs(ms: number): string {
  const dt = new Date(ms)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function unixStart(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Math.floor(new Date(y, (m || 1) - 1, d || 1).getTime() / 1000)
}

function covers(entry: MemEntry, from: string, to: string): boolean {
  if (Date.now() - entry.fetchedAt > FRESH_MS) return false
  let first = '9999-99-99'
  let last = '0000-00-00'
  for (const date of entry.closes.keys()) {
    if (date < first) first = date
    if (date > last) last = date
  }
  if (entry.closes.size === 0) return false
  return first <= from && last >= addDays(to, -5)
}

type YahooChart = {
  chart?: {
    result?: Array<{
      meta?: { currency?: string }
      timestamp?: number[]
      indicators?: { quote?: Array<{ close?: Array<number | null> }> }
    }> | null
  }
}

function parseYahoo(data: YahooChart): CloseSeries | null {
  const result = data.chart?.result?.[0]
  const timestamps = result?.timestamp
  const closes = result?.indicators?.quote?.[0]?.close
  if (!result || !timestamps || !closes) return null
  const rawCurrency = result.meta?.currency ?? 'USD'
  const pence = rawCurrency === 'GBp' || rawCurrency.toUpperCase() === 'GBX'
  const currency = pence ? 'GBP' : rawCurrency.toUpperCase()
  const map = new Map<string, number>()
  timestamps.forEach((ts, i) => {
    const raw = closes[i]
    if (raw == null || !Number.isFinite(raw)) return
    map.set(isoFromMs(ts * 1000), pence ? raw / 100 : raw)
  })
  if (map.size === 0) return null
  return { currency, closes: map }
}

async function fetchJson(url: string): Promise<unknown | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), FETCH_MS)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function proxied(direct: string): string[] {
  return [...READ_PROXIES.map((proxy) => `${proxy}${direct}`), direct]
}

async function fetchYahoo(symbol: string, from: string, to: string): Promise<CloseSeries | null> {
  const period1 = unixStart(from)
  const period2 = unixStart(addDays(to, 1))
  const direct =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}` +
    `?interval=1d&period1=${period1}&period2=${period2}`
  for (const url of proxied(direct)) {
    const data = await fetchJson(url)
    if (!data) continue
    const series = parseYahoo(data as YahooChart)
    if (series) return series
  }
  return null
}

async function fetchBinance(symbol: string, from: string, to: string): Promise<CloseSeries | null> {
  const map = new Map<string, number>()
  let start = unixStart(from) * 1000
  const end = unixStart(addDays(to, 1)) * 1000
  for (let page = 0; page < 8 && start < end; page++) {
    const url =
      `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}` +
      `&interval=1d&startTime=${start}&endTime=${end}&limit=1000`
    const res = await fetch(url)
    if (!res.ok) return map.size > 0 ? { currency: 'USD', closes: map } : null
    const rows = (await res.json()) as Array<[number, string, string, string, string]>
    if (!Array.isArray(rows) || rows.length === 0) break
    for (const row of rows) {
      const close = Number(row[4])
      if (!Number.isFinite(close)) continue
      map.set(isoFromMs(row[0]), close)
    }
    const lastOpen = rows[rows.length - 1]?.[0]
    if (!lastOpen || lastOpen < start) break
    start = lastOpen + 86_400_000
  }
  if (map.size === 0) return null
  return { currency: 'USD', closes: map }
}

function parseFx(data: { rates?: Record<string, { EUR?: number }> }): CloseSeries | null {
  const map = new Map<string, number>()
  for (const [date, row] of Object.entries(data.rates ?? {})) {
    const rate = row.EUR
    if (rate != null && Number.isFinite(rate)) map.set(date, rate)
  }
  if (map.size === 0) return null
  return { currency: 'EUR', closes: map }
}

async function fetchFx(currency: string, from: string, to: string): Promise<CloseSeries | null> {
  const query = `from=${encodeURIComponent(currency)}&to=EUR`
  const urls = [
    `https://api.frankfurter.dev/v1/${from}..${to}?${query}`,
    `https://api.frankfurter.app/${from}..${to}?${query}`,
  ]
  for (const url of urls) {
    const data = await fetchJson(url)
    if (!data) continue
    const series = parseFx(data as { rates?: Record<string, { EUR?: number }> })
    if (series) return series
  }
  return null
}

async function cached(
  mem: Map<string, MemEntry>,
  key: string,
  from: string,
  to: string,
  load: () => Promise<CloseSeries | null>,
): Promise<CloseSeries | null> {
  const hit = mem.get(key)
  if (hit && covers(hit, from, to)) {
    return { currency: hit.currency, closes: hit.closes }
  }
  try {
    const series = await load()
    if (!series) return hit ? { currency: hit.currency, closes: hit.closes } : null
    mem.set(key, { ...series, fetchedAt: Date.now() })
    return series
  } catch {
    return hit ? { currency: hit.currency, closes: hit.closes } : null
  }
}

export function getYahooCloses(symbol: string, from: string, to: string): Promise<CloseSeries | null> {
  return cached(seriesMem, `yahoo:${symbol}`, from, to, () => fetchYahoo(symbol, from, to))
}

export function getBinanceCloses(symbol: string, from: string, to: string): Promise<CloseSeries | null> {
  return cached(seriesMem, `binance:${symbol}`, from, to, () => fetchBinance(symbol, from, to))
}

/** Euros por 1 unidad de la divisa. */
export function getEurRates(currency: string, from: string, to: string): Promise<CloseSeries | null> {
  if (currency.toUpperCase() === 'EUR') {
    return Promise.resolve({ currency: 'EUR', closes: new Map([[from, 1]]) })
  }
  return cached(fxMem, `fx:${currency}`, from, to, () => fetchFx(currency, from, to))
}
