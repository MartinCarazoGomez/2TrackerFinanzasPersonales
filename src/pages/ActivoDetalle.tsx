import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  AssetPriceChart,
  type AssetMarker,
  type AssetPoint,
} from '../components/AssetPriceChart'
import { HoldingLogo } from '../components/HoldingLogo'
import { usePortfolio } from '../context/PortfolioContext'
import { usePreferences } from '../context/PreferencesContext'
import type { PortfolioEvent, PortfolioEventKind } from '../data/portfolioHistory'
import { usePortfolioSheet } from '../hooks/usePortfolioSheet'
import { HIDDEN_MONEY, formatMoney, todayISO } from '../lib/format'
import {
  getBinanceCloses,
  getEurRates,
  getYahooCloses,
  marketForTicker,
} from '../data/priceHistory'
import { TIPO_LABELS, type Holding } from '../types/portfolio'
import './ActivoDetalle.css'

type Mode = 'eur' | 'origen'

export function ActivoDetalle() {
  const { id: rawId } = useParams<{ id: string }>()
  const id = rawId ? decodeURIComponent(rawId) : ''
  const sheet = usePortfolioSheet()
  const { holdings } = usePortfolio()
  const { hideAmounts, showCents } = usePreferences()
  const [mode, setMode] = useState<Mode>('eur')
  const [series, setSeries] = useState<{
    currency: string
    closes: Map<string, number>
    fx: Map<string, number> | null
  } | null>(null)
  const [chartState, setChartState] = useState<'loading' | 'ready' | 'empty'>('loading')

  const holding = useMemo(() => {
    return (
      sheet.holdings.find((item) => item.id === id) ??
      holdings.find((item) => item.id === id) ??
      null
    )
  }, [sheet.holdings, holdings, id])

  const events = useMemo(() => {
    if (!holding) return []
    const symbol = holding.symbol.toUpperCase()
    return sheet.events.filter((event) => event.ticker.toUpperCase() === symbol)
  }, [holding, sheet.events])

  const from = useMemo(() => {
    const dates = events.map((event) => event.fecha).sort()
    return shift(dates[0] ?? shift(todayISO(), -365), -7)
  }, [events])

  useEffect(() => {
    if (!holding) return
    let cancel = false
    setChartState('loading')
    setSeries(null)
    void loadSeries(holding, from, todayISO()).then((next) => {
      if (cancel) return
      setSeries(next)
      setChartState(next ? 'ready' : 'empty')
    })
    return () => {
      cancel = true
    }
  }, [holding, from])

  if (!holding) {
    if (sheet.holdings.length === 0 && sheet.status !== 'error') {
      return (
        <section className="page">
          <p className="activo__wait">Cargando el título…</p>
        </section>
      )
    }
    return <Navigate to="/portfolio" replace />
  }

  const chart = series ? projectSeries(series, mode, events, hideAmounts, showCents) : null
  const currencyLabel = series?.currency || holding.moneda

  return (
    <section className="page activo">
      <Link className="activo__back" to="/portfolio">
        Portfolio
      </Link>
      <header className="activo__head">
        <HoldingLogo symbol={holding.symbol} tipo={holding.tipo} name={holding.name} />
        <div>
          <p className="page__eyebrow">{TIPO_LABELS[holding.tipo]}</p>
          <h1>{holding.name}</h1>
          <p className="activo__meta">
            {formatQty(holding.cantidad, holding.symbol)} {unitWord(holding)} · {holding.moneda}
          </p>
        </div>
      </header>

      {chartState === 'loading' ? (
        <p className="activo__wait">Cargando la evolución…</p>
      ) : chart && chart.points.length > 0 ? (
        <AssetPriceChart
          points={chart.points}
          markers={chart.markers}
          color="var(--accent)"
          formatValue={(value) =>
            hideAmounts
              ? HIDDEN_MONEY
              : formatMoney(value, {
                  currency: mode === 'eur' ? 'EUR' : currencyLabel,
                  cents: showCents,
                })
          }
          currencyLabel={currencyLabel}
          mode={mode}
          onToggleMode={() => setMode((current) => (current === 'eur' ? 'origen' : 'eur'))}
        />
      ) : (
        <p className="activo__wait">Este título no tiene cotización diaria.</p>
      )}

      <EventList
        title="Compras"
        events={events.filter((event) => event.kind === 'compra' || event.kind === 'aportacion')}
        hideAmounts={hideAmounts}
        showCents={showCents}
      />
      <EventList
        title="Ventas"
        events={events.filter((event) => event.kind === 'venta' || event.kind === 'retirada')}
        hideAmounts={hideAmounts}
        showCents={showCents}
      />
      <EventList
        title="Dividendos"
        events={events.filter((event) => event.kind === 'dividendo')}
        hideAmounts={hideAmounts}
        showCents={showCents}
      />
    </section>
  )
}

function EventList({
  title,
  events,
  hideAmounts,
  showCents,
}: {
  title: string
  events: PortfolioEvent[]
  hideAmounts: boolean
  showCents: boolean
}) {
  return (
    <section className="activo__block">
      <h2>{title}</h2>
      {events.length === 0 ? (
        <p className="activo__empty">Sin {title.toLowerCase()}.</p>
      ) : (
        <ul>
          {events.map((event) => (
            <li key={event.id}>
              <time dateTime={event.fecha}>{longDate(event.fecha)}</time>
              <span>{eventLine(event, hideAmounts, showCents)}</span>
              <strong>
                {hideAmounts
                  ? HIDDEN_MONEY
                  : formatMoney(event.importeEur, { currency: 'EUR', cents: showCents })}
              </strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function eventLine(event: PortfolioEvent, hideAmounts: boolean, showCents: boolean): string {
  if (hideAmounts) return HIDDEN_MONEY
  const money = formatMoney(event.importeDivisa, { currency: event.divisa, cents: showCents })
  if (event.kind === 'dividendo' || event.kind === 'aportacion' || event.kind === 'retirada') {
    const name =
      event.kind === 'aportacion' ? 'Aportación · ' : event.kind === 'retirada' ? 'Retirada · ' : ''
    return `${name}${money}`
  }
  const qty = Number.isFinite(event.cantidad)
    ? event.cantidad.toLocaleString('es-ES', { maximumFractionDigits: 4 })
    : '—'
  const price = Number.isFinite(event.precioUnitario)
    ? formatMoney(event.precioUnitario, { currency: event.divisa, cents: showCents })
    : '—'
  return `${qty} · ${price} · ${money}`
}

function projectSeries(
  series: { currency: string; closes: Map<string, number>; fx: Map<string, number> | null },
  mode: Mode,
  events: PortfolioEvent[],
  hideAmounts: boolean,
  showCents: boolean,
): { points: AssetPoint[]; markers: AssetMarker[] } {
  const dates = [...series.closes.keys()].sort()
  const fxDates = series.fx ? [...series.fx.keys()].sort() : []
  const rateAt = (date: string) => {
    if (series.currency === 'EUR') return 1
    if (!series.fx || fxDates.length === 0) return null
    let best: string | null = null
    for (const day of fxDates) {
      if (day <= date) best = day
      else break
    }
    const key = best ?? fxDates[0]
    return series.fx.get(key) ?? null
  }
  const points = dates.flatMap((date) => {
    const close = series.closes.get(date)
    if (close == null) return []
    if (mode === 'origen') return [{ date, value: close }]
    const rate = rateAt(date)
    if (rate == null) return []
    return [{ date, value: close * rate }]
  })
  const markers = events.flatMap((event) => {
    const kind = markerKind(event.kind)
    if (!kind) return []
    const point = points.reduce<AssetPoint | null>((best, candidate) => {
      if (candidate.date > event.fecha) return best
      if (!best || candidate.date > best.date) return candidate
      return best
    }, null)
    if (!point || daysBetween(point.date, event.fecha) > 7) return []
    return [
      {
        date: event.fecha,
        kind,
        label: `${markerName(event.kind)} · ${longDate(event.fecha)} · ${
          hideAmounts
            ? HIDDEN_MONEY
            : formatMoney(event.importeEur, { currency: 'EUR', cents: showCents })
        }`,
      },
    ]
  })
  return { points, markers }
}

function markerKind(kind: PortfolioEventKind): AssetMarker['kind'] | null {
  if (kind === 'compra' || kind === 'aportacion') return 'compra'
  if (kind === 'venta' || kind === 'retirada') return 'venta'
  if (kind === 'dividendo') return 'dividendo'
  return null
}

function markerName(kind: PortfolioEventKind): string {
  if (kind === 'compra') return 'Compra'
  if (kind === 'venta') return 'Venta'
  if (kind === 'dividendo') return 'Dividendo'
  if (kind === 'aportacion') return 'Aportación'
  return 'Retirada'
}

async function loadSeries(holding: Holding, from: string, to: string) {
  if (holding.tipo === 'divisa') {
    if (holding.moneda === 'EUR') return null
    const fx = await getEurRates(holding.moneda, from, to)
    if (!fx) return null
    const closes = new Map<string, number>()
    for (const date of fx.closes.keys()) closes.set(date, 1)
    return { currency: holding.moneda, closes, fx: fx.closes }
  }
  const market = marketForTicker(holding.symbol)
  if (!market) return null
  const series =
    market.kind === 'binance'
      ? await getBinanceCloses(market.id, from, to)
      : await getYahooCloses(market.id, from, to)
  if (!series) return null
  const fx =
    series.currency === 'EUR' ? null : await getEurRates(series.currency, from, to)
  return { currency: series.currency, closes: series.closes, fx: fx?.closes ?? null }
}

function unitWord(holding: Holding): string {
  if (holding.tipo === 'crypto') return 'unidades'
  if (holding.tipo === 'otro') return 'participaciones'
  if (holding.tipo === 'divisa') return holding.symbol.toUpperCase()
  if (holding.tipo === 'etf') return 'participaciones'
  return 'acciones'
}

function formatQty(amount: number, symbol: string): string {
  const digits = symbol.toUpperCase() === 'BTC' ? 3 : 1
  return amount.toLocaleString('es-ES', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function longDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  if (!year || !month || !day) return iso
  return new Date(year, month - 1, day).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function shift(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year || 2020, (month || 1) - 1, (day || 1) + days)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  const left = Date.UTC(ay, (am || 1) - 1, ad || 1)
  const right = Date.UTC(by, (bm || 1) - 1, bd || 1)
  return Math.abs(Math.round((right - left) / 86_400_000))
}
