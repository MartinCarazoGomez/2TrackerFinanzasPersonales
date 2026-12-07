import { memo, useEffect, useId, useMemo, useState } from 'react'
import { EvolutionChart } from '../components/EvolutionChart'
import { RangeSlider } from '../components/RangeSlider'
import { useMovimientos } from '../context/MovimientosContext'
import { usePortfolio } from '../context/PortfolioContext'
import { useTheme } from '../context/ThemeContext'
import { useLiveQuotes, type LiveQuoteMap } from '../hooks/useLiveQuotes'
import { usePatrimonioSheet } from '../hooks/usePatrimonioSheet'
import { APP_NAME, APP_STORAGE_PREFIX } from '../lib/appName'
import { formatFecha, todayISO } from '../lib/format'
import {
  DISPLAY_CURRENCIES,
  convertAmount,
  getRates,
  type DisplayCurrency,
} from '../lib/fx'
import {
  buildPatrimonioModel,
  isISODate,
  presetBounds,
  presetTitle,
  seriesFor,
  stepValue,
  toLocalISODate,
  type PatrimonioModel,
  type RangePresetId,
  type SeriesPoint,
} from '../lib/patrimonioSeries'
import type { Holding } from '../types/portfolio'
import './Movimientos.css'
import './Patrimonio.css'

const GASTO_COLOR = '#be123c'
const INGRESO_COLOR = '#15803d'

function readDisplayCurrency(): DisplayCurrency {
  try {
    const stored = localStorage.getItem(`${APP_STORAGE_PREFIX}-display-currency`)
    if (stored && (DISPLAY_CURRENCIES as readonly string[]).includes(stored)) {
      return stored as DisplayCurrency
    }
  } catch {
    /* ignore */
  }
  return 'EUR'
}

function marketValue(
  holding: Holding,
  quote: { price: number; currency: string } | undefined,
  display: string,
  rates: Record<string, number>,
): number {
  if (holding.tipo === 'divisa') {
    return convertAmount(
      holding.cantidad,
      holding.symbol.toUpperCase(),
      display,
      rates,
      display,
    )
  }
  const unit = quote?.price ?? holding.precioMedio
  if (unit == null || !Number.isFinite(unit)) return 0
  const from = (quote?.currency || holding.moneda || 'EUR').toUpperCase()
  return convertAmount(holding.cantidad * unit, from, display, rates, display)
}

/** Primera cotización completa. Así el gráfico no tiembla con cada tick. */
function usePortfolioSnapshot(holdings: Holding[]): LiveQuoteMap {
  const { quotes } = useLiveQuotes(holdings)
  const holdingKey = holdings
    .map((h) => `${h.id}:${h.symbol}:${h.tipo}`)
    .join('|')
  const [frozen, setFrozen] = useState<{
    key: string
    quotes: LiveQuoteMap
  } | null>(null)
  const complete =
    holdings.length > 0 && holdings.every((h) => quotes[h.id] != null)

  if (complete && (frozen == null || frozen.key !== holdingKey)) {
    setFrozen({ key: holdingKey, quotes })
  }

  if (!complete || frozen == null || frozen.key !== holdingKey) return {}
  return frozen.quotes
}

export function Patrimonio() {
  const { accent } = useTheme()
  const { movimientos } = useMovimientos()
  const { holdings } = usePortfolio()
  const sheet = usePatrimonioSheet()
  const snapshot = usePortfolioSnapshot(sheet.steps ? [] : holdings)
  const [displayCurrency] = useState<DisplayCurrency>(readDisplayCurrency)
  const [rates, setRates] = useState<Record<string, number>>({ EUR: 1 })

  useEffect(() => {
    let cancelled = false
    const load = () => {
      void getRates(displayCurrency).then((c) => {
        if (!cancelled) setRates(c.rates)
      })
    }
    load()
    const id = window.setInterval(load, 60_000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [displayCurrency])

  const format = useMemo(() => {
    const fmt = new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: displayCurrency,
      maximumFractionDigits: displayCurrency === 'JPY' ? 0 : 2,
    })
    return (n: number) => fmt.format(n)
  }, [displayCurrency])

  const assets = useMemo(
    () =>
      holdings.map((h) => ({
        since: toLocalISODate(h.creadoEn) || '1970-01-01',
        value: marketValue(h, snapshot[h.id], displayCurrency, rates),
      })),
    [holdings, snapshot, displayCurrency, rates],
  )

  const model = useMemo(
    () =>
      buildPatrimonioModel(
        movimientos,
        assets,
        displayCurrency,
        rates,
        sheet.steps,
      ),
    [movimientos, assets, displayCurrency, rates, sheet.steps],
  )

  const syncLabel =
    sheet.status === 'loading'
      ? 'Sincronizando hoja…'
      : sheet.status === 'error'
        ? (sheet.error ?? 'No se pudo leer la hoja')
        : sheet.fetchedAt
          ? `Hoja de patrimonio · ${new Date(sheet.fetchedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
          : 'Hoja de patrimonio'

  return (
    <section className="page patrimonio">
      <header className="page__header">
        <p className="page__eyebrow">{APP_NAME}</p>
        <h1>Patrimonio</h1>
        <p className="page__lead">
          Evolución de gastos, ingresos y patrimonio. El patrimonio sale de tu
          hoja de seguimiento.
        </p>
        <div className="movimientos__sync">
          <span className={`movimientos__sync-status is-${sheet.status}`}>
            {syncLabel}
          </span>
          <button
            type="button"
            className="movimientos__sync-btn"
            onClick={() => void sheet.refresh()}
            disabled={sheet.status === 'loading'}
          >
            Actualizar
          </button>
        </div>
      </header>

      <EvolutionCard
        title="Gastos"
        kind="gasto"
        tone="gasto"
        color={GASTO_COLOR}
        mode="sum"
        footnote="Por fecha de pago."
        model={model}
        format={format}
      />
      <EvolutionCard
        title="Ingresos"
        kind="ingreso"
        tone="ingreso"
        color={INGRESO_COLOR}
        mode="sum"
        footnote="Por fecha de cobro."
        model={model}
        format={format}
      />
      <EvolutionCard
        title="Patrimonio"
        kind="patrimonio"
        tone="patrimonio"
        color={accent}
        mode="level"
        footnote={
          model.portfolioFromSheet
            ? 'Cierre de mercado de cada día.'
            : 'Saldo acumulado y cartera.'
        }
        model={model}
        format={format}
      />
    </section>
  )
}

const EvolutionCard = memo(function EvolutionCard({
  title,
  kind,
  tone,
  color,
  mode,
  footnote,
  model,
  format,
}: {
  title: string
  kind: 'gasto' | 'ingreso' | 'patrimonio'
  tone: 'gasto' | 'ingreso' | 'patrimonio'
  color: string
  mode: 'sum' | 'level'
  footnote: string
  model: PatrimonioModel
  format: (n: number) => string
}) {
  const panelId = useId()
  const [preset, setPreset] = useState<RangePresetId>('3m')
  const [customOpen, setCustomOpen] = useState(false)
  const initialCustom = presetBounds('3m', todayISO(), null)
  const [customFrom, setCustomFrom] = useState(initialCustom.from)
  const [customTo, setCustomTo] = useState(initialCustom.to)

  const bounds = presetBounds(preset, todayISO(), model.earliest)
  const points = seriesFor(model, kind, bounds.from, bounds.to)
  const primary = totalOf(points, mode)
  const delta =
    mode === 'level' && points.length >= 2
      ? points[points.length - 1].value - points[0].value
      : 0
  const cartera =
    kind === 'patrimonio' ? stepValue(model.portfolioSteps, bounds.to) : 0
  const saldo =
    kind === 'patrimonio' ? stepValue(model.cashSteps, bounds.to) : 0
  const isEmpty =
    mode === 'sum'
      ? primary === 0
      : Math.abs(primary) < 0.005 && Math.abs(cartera) < 0.005 && Math.abs(saldo) < 0.005

  const customReady = isISODate(customFrom) && isISODate(customTo)
  const customInvalid = customReady && customFrom > customTo
  const customPoints =
    customOpen && customReady && !customInvalid
      ? seriesFor(model, kind, customFrom, customTo)
      : []
  const customPrimary = totalOf(customPoints, mode)

  return (
    <article className={`evo-card evo-card--${tone}`}>
      <div className="evo-card__top">
        <div>
          <h2>{title}</h2>
          <p className="evo-card__sub">{footnote}</p>
        </div>
        <div className="evo-card__metric">
          <strong className="evo-card__value">{format(primary)}</strong>
          {mode === 'level' && points.length >= 2 && (
            <span
              className={
                delta > 0.004
                  ? 'evo-card__delta evo-card__delta--pos'
                  : delta < -0.004
                    ? 'evo-card__delta evo-card__delta--neg'
                    : 'evo-card__delta'
              }
            >
              {delta > 0 ? '+' : ''}
              {format(delta)}
              <small>en el periodo</small>
            </span>
          )}
        </div>
      </div>

      <RangeSlider value={preset} onChange={setPreset} />

      <EvolutionChart
        points={points}
        color={color}
        formatValue={format}
        baselineZero={mode === 'sum'}
        ariaLabel={`${title}. ${presetTitle(preset)}. ${format(primary)}`}
      />

      {isEmpty ? (
        <p className="evo-card__note">
          {mode === 'sum'
            ? 'Sin movimientos en este periodo.'
            : 'Sin saldo ni cartera en este periodo.'}
        </p>
      ) : (
        kind === 'patrimonio' &&
          (model.portfolioFromSheet ? (
            <p className="evo-card__note">
              Cada día usa el cierre de ese día y la cantidad del historial. La
              cripto sin fecha de compra usa la cantidad de ahora. Lo que no
              cotiza se queda al precio de la operación.
            </p>
          ) : (
            <>
              <div className="evo-card__split">
                <span>
                  Cartera <strong>{format(cartera)}</strong>
                </span>
                <span>
                  Saldo <strong>{format(saldo)}</strong>
                </span>
              </div>
              <p className="evo-card__note">
                La cartera entra a valor de hoy desde que añadiste cada activo.
                El saldo es ingresos menos gastos acumulados.
              </p>
            </>
          ))
      )}

      <button
        type="button"
        className={`evo-custom-btn${customOpen ? ' is-open' : ''}`}
        aria-expanded={customOpen}
        aria-controls={panelId}
        onClick={() => setCustomOpen((open) => !open)}
      >
        Rango personalizado
      </button>

      {customOpen && (
        <div className="evo-custom" id={panelId}>
          <div className="evo-custom__dates">
            <label>
              Desde
              <input
                type="date"
                value={customFrom}
                max={customTo || todayISO()}
                onChange={(e) => setCustomFrom(e.target.value)}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                value={customTo}
                min={customFrom || undefined}
                max={todayISO()}
                onChange={(e) => setCustomTo(e.target.value)}
              />
            </label>
          </div>

          {!customReady ? (
            <p className="evo-custom__error">Elige una fecha de inicio y otra de fin.</p>
          ) : customInvalid ? (
            <p className="evo-custom__error">
              La fecha inicial tiene que ser anterior o igual a la final.
            </p>
          ) : (
            <>
              <div className="evo-custom__head">
                <h3>
                  {formatFecha(customFrom)} – {formatFecha(customTo)}
                </h3>
                <strong>{format(customPrimary)}</strong>
              </div>
              <EvolutionChart
                points={customPoints}
                color={color}
                formatValue={format}
                baselineZero={mode === 'sum'}
                ariaLabel={`${title} del ${customFrom} al ${customTo}. ${format(customPrimary)}`}
              />
            </>
          )}
        </div>
      )}
    </article>
  )
})

function totalOf(points: SeriesPoint[], mode: 'sum' | 'level'): number {
  if (points.length === 0) return 0
  if (mode === 'level') return points[points.length - 1].value
  return points.reduce((sum, point) => sum + point.value, 0)
}
