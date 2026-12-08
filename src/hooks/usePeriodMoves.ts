import { useEffect, useState } from 'react'
import {
  getBinanceCloses,
  getEurRates,
  getYahooCloses,
  marketForTicker,
  type CloseSeries,
} from '../data/priceHistory'
import type { SheetHolding } from '../data/portfolioSheet'
import { todayISO } from '../lib/format'

export type Move = { abs: number; rel: number }

export type PeriodMoves = {
  dia: Move | null
  semana: Move | null
  mes: Move | null
  ytd: Move | null
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1 + months, d || 1)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function lastOnOrBefore(series: CloseSeries | null, date: string): number | null {
  if (!series) return null
  let best: string | null = null
  let value = NaN
  for (const [day, price] of series.closes) {
    if (day <= date && (best == null || day > best)) {
      best = day
      value = price
    }
  }
  return best == null || !Number.isFinite(value) ? null : value
}

function pack(now: number, then: number | null): Move | null {
  if (then == null || !Number.isFinite(then) || then === 0) return null
  const abs = now - then
  return { abs, rel: abs / then }
}

export function usePeriodMoves(holdings: SheetHolding[]): {
  moves: Record<string, PeriodMoves>
  ready: boolean
} {
  const [snapshot, setSnapshot] = useState<{
    key: string
    moves: Record<string, PeriodMoves>
  } | null>(null)
  const key = holdings
    .map((h) => `${h.id}:${h.cantidad}:${h.valorEur}:${h.symbol}`)
    .join('|')
  const ready = holdings.length === 0 || snapshot?.key === key
  const moves = snapshot?.key === key ? snapshot.moves : {}

  useEffect(() => {
    if (holdings.length === 0) return
    let cancelled = false
    const list = holdings
    const requestKey = key

    async function run() {
      const today = todayISO()
      const year = Number(today.slice(0, 4))
      const from = `${year - 1}-12-01`
      const targets = {
        dia: addDays(today, -1),
        semana: addDays(today, -7),
        mes: addMonths(today, -1),
        ytd: `${year - 1}-12-31`,
      }

      const seriesList = await Promise.all(
        list.map(async (holding) => {
          const market = marketForTicker(holding.symbol)
          if (!market) return null
          if (market.kind === 'binance') return getBinanceCloses(market.id, from, today)
          return getYahooCloses(market.id, from, today)
        }),
      )

      const currencies = new Set<string>()
      for (const series of seriesList) {
        if (series && series.currency !== 'EUR') currencies.add(series.currency)
      }
      const fxEntries = await Promise.all(
        [...currencies].map(async (currency) => {
          const rates = await getEurRates(currency, from, today)
          return [currency, rates] as const
        }),
      )
      const fx = new Map(fxEntries)

      const next: Record<string, PeriodMoves> = {}
      list.forEach((holding, index) => {
        const series = seriesList[index] ?? null
        const currency = series?.currency ?? 'EUR'
        const rates = currency === 'EUR' ? null : (fx.get(currency) ?? null)
        const at = (date: string) => {
          const price = lastOnOrBefore(series, date)
          if (price == null) return null
          const rate = currency === 'EUR' ? 1 : lastOnOrBefore(rates, date)
          if (rate == null) return null
          return holding.cantidad * price * rate
        }
        next[holding.id] = {
          dia: pack(holding.valorEur, at(targets.dia)),
          semana: pack(holding.valorEur, at(targets.semana)),
          mes: pack(holding.valorEur, at(targets.mes)),
          ytd: pack(holding.valorEur, at(targets.ytd)),
        }
      })

      if (!cancelled) setSnapshot({ key: requestKey, moves: next })
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [key, holdings])

  return { moves, ready }
}
