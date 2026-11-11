import { useEffect, useMemo, useRef, useState } from 'react'
import { resolveQuote, toMarketSymbol, type Quote } from '../data/liveQuotes'
import type { Holding } from '../types/portfolio'

export type LiveQuoteMap = Record<string, Quote>

/**
 * Actualiza cotizaciones cada 1 segundo.
 * Crypto (Binance) en cada tick; Yahoo/FX cada 5 ticks + micro-simulación entre medias.
 */
export function useLiveQuotes(holdings: Holding[]): {
  quotes: LiveQuoteMap
  tickAt: number
} {
  const [quotes, setQuotes] = useState<LiveQuoteMap>({})
  const [tickAt, setTickAt] = useState(Date.now())
  const sessionOpen = useRef<Record<string, number>>({})
  const quotesRef = useRef<LiveQuoteMap>({})
  const holdingsRef = useRef(holdings)
  const tickCount = useRef(0)
  holdingsRef.current = holdings

  const holdingKey = useMemo(
    () =>
      holdings
        .map((h) => `${h.id}:${h.symbol}:${h.tipo}`)
        .sort()
        .join('|'),
    [holdings],
  )

  useEffect(() => {
    let cancelled = false
    tickCount.current = 0

    async function tick() {
      const list = holdingsRef.current
      if (list.length === 0) {
        if (!cancelled) {
          quotesRef.current = {}
          setQuotes({})
          setTickAt(Date.now())
        }
        return
      }

      tickCount.current += 1
      const heavy = tickCount.current === 1 || tickCount.current % 5 === 0
      const prev = quotesRef.current
      const next: LiveQuoteMap = {}

      await Promise.all(
        list.map(async (h) => {
          const market = toMarketSymbol(h.symbol, h.tipo)
          const allowHeavy =
            market.kind === 'binance' ||
            market.kind === 'cash' ||
            (heavy && (market.kind === 'yahoo' || market.kind === 'fx'))

          const seed =
            h.precioMedio ?? sessionOpen.current[h.id] ?? prev[h.id]?.price

          const q = await resolveQuote({
            symbol: h.symbol,
            tipo: h.tipo,
            seedPrice: seed,
            prev: prev[h.id],
            allowHeavyFetch: allowHeavy,
          })

          if (sessionOpen.current[h.id] == null) {
            sessionOpen.current[h.id] = q.price
          }

          const open = sessionOpen.current[h.id]
          next[h.id] = {
            ...q,
            changePct: open ? ((q.price - open) / open) * 100 : 0,
          }
        }),
      )

      if (!cancelled) {
        quotesRef.current = next
        setQuotes(next)
        setTickAt(Date.now())
      }
    }

    void tick()
    const id = window.setInterval(() => {
      void tick()
    }, 1000)

    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [holdingKey])

  return { quotes, tickAt }
}
