import { memo, useEffect, useMemo, useState } from 'react'
import { EvolutionChart } from '../components/EvolutionChart'
import { RangeSlider } from '../components/RangeSlider'
import { useMovimientos } from '../context/MovimientosContext'
import { usePortfolio } from '../context/PortfolioContext'
import { useTheme } from '../context/ThemeContext'
import { useLiveQuotes, type LiveQuoteMap } from '../hooks/useLiveQuotes'
import { usePatrimonioSheet } from '../hooks/usePatrimonioSheet'
import { APP_NAME, APP_STORAGE_PREFIX } from '../lib/appName'
import { todayISO } from '../lib/format'
import {
  DISPLAY_CURRENCIES,
  convertAmount,
  getRates,
  type DisplayCurrency,
} from '../lib/fx'
import {
  buildPatrimonioModel,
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
  const { movimientos, devengos } = useMovimientos()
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

  const accrualModel = useMemo(
    () =>
      buildPatrimonioModel(
        devengos.map((item) => ({
          fecha: item.fecha,
          tipo: item.tipo,
          cantidad: item.cantidad,
          currency: item.currency,
        })),
        [],
        displayCurrency,
        rates,
      ),
    [devengos, displayCurrency, rates],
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

      <FlowCard model={model} accrual={accrualModel} format={format} />
      <PatrimonioCard
        model={model}
        format={format}
        color={accent}
      />
    </section>
  )
}

const FlowCard = memo(function FlowCard({
  model,
  accrual,
  format,
}: {
  model: PatrimonioModel
  accrual: PatrimonioModel
  format: (n: number) => string
}) {
  const [preset, setPreset] = useState<RangePresetId>('3m')
  const [devengados, setDevengados] = useState(false)
  const source = devengados ? accrual : model
  const bounds = presetBounds(preset, todayISO(), source.earliest)
  const ingresos = seriesFor(source, 'ingreso', bounds.from, bounds.to)
  const gastos = seriesFor(source, 'gasto', bounds.from, bounds.to)
  const totalIngresos = totalOf(ingresos, 'sum')
  const totalGastos = totalOf(gastos, 'sum')
  const empty = totalIngresos === 0 && totalGastos === 0

  return (
    <article className="evo-card evo-card--flow">
      <div className="evo-card__top evo-card__top--stack">
        <div className="evo-card__title-row">
          <h2>Ingresos y gastos</h2>
          <button
            type="button"
            className={`flow-switch${devengados ? ' is-on' : ''}`}
            aria-pressed={devengados}
            onClick={() => setDevengados((on) => !on)}
          >
            Devengados
            <span className="flow-switch__track" aria-hidden="true">
              <span className="flow-switch__knob" />
            </span>
          </button>
        </div>
        <div className="evo-card__metrics">
          <div className="evo-card__metric-line evo-card__metric-line--ingreso">
            <span>Ingresos</span>
            <strong>{format(totalIngresos)}</strong>
          </div>
          <div className="evo-card__metric-line evo-card__metric-line--gasto">
            <span>Gastos</span>
            <strong>{format(totalGastos)}</strong>
          </div>
        </div>
      </div>

      <RangeSlider value={preset} onChange={setPreset} />

      <EvolutionChart
        points={ingresos}
        color={INGRESO_COLOR}
        overlayPoints={gastos}
        overlayColor={GASTO_COLOR}
        primaryTipLabel="Ingresos"
        overlayTipLabel="Gastos"
        formatValue={format}
        baselineZero
        ariaLabel={`Ingresos y gastos${devengados ? ' devengados' : ''}. ${presetTitle(preset)}. Ingresos ${format(totalIngresos)}. Gastos ${format(totalGastos)}`}
      />

      {empty ? (
        <p className="evo-card__note">
          {devengados
            ? 'Sin devengos en este periodo.'
            : 'Sin movimientos en este periodo.'}
        </p>
      ) : null}
    </article>
  )
})

const PatrimonioCard = memo(function PatrimonioCard({
  model,
  format,
  color,
}: {
  model: PatrimonioModel
  format: (n: number) => string
  color: string
}) {
  const [preset, setPreset] = useState<RangePresetId>('3m')
  const [ajustar, setAjustar] = useState(false)
  const bounds = presetBounds(preset, todayISO(), model.earliest)
  const points = seriesFor(model, 'patrimonio', bounds.from, bounds.to)
  const yDomain = ajustar ? thousandDomain(points) : undefined
  const primary = totalOf(points, 'level')
  const delta =
    points.length >= 2 ? points[points.length - 1].value - points[0].value : 0
  const cartera = stepValue(model.portfolioSteps, bounds.to)
  const saldo = stepValue(model.cashSteps, bounds.to)
  const isEmpty =
    Math.abs(primary) < 0.005 &&
    Math.abs(cartera) < 0.005 &&
    Math.abs(saldo) < 0.005

  return (
    <article className="evo-card evo-card--patrimonio">
      <div className="evo-card__top">
        <div className="evo-card__heading">
          <h2>Patrimonio</h2>
          <button
            type="button"
            className={`flow-switch${ajustar ? ' is-on' : ''}`}
            aria-pressed={ajustar}
            onClick={() => setAjustar((on) => !on)}
          >
            Ajustar
            <span className="flow-switch__track" aria-hidden="true">
              <span className="flow-switch__knob" />
            </span>
          </button>
        </div>
        <div className="evo-card__metric">
          <strong className="evo-card__value">{format(primary)}</strong>
          {points.length >= 2 && (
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
        yDomain={yDomain}
        ariaLabel={`Patrimonio. ${presetTitle(preset)}. ${format(primary)}${
          yDomain
            ? `. Escala de ${format(yDomain.min)} a ${format(yDomain.max)}`
            : ''
        }`}
      />

      {isEmpty ? (
        <p className="evo-card__note">Sin saldo ni cartera en este periodo.</p>
      ) : model.portfolioFromSheet ? (
        <p className="evo-card__note">
          Cada día usa el cierre de ese día y la cantidad del historial. El valor
          de hoy es el de la hoja. La cripto sin fecha de compra usa la cantidad
          de ahora.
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
            La cartera entra a valor de hoy desde que añadiste cada activo. El
            saldo es ingresos menos gastos acumulados.
          </p>
        </>
      )}
    </article>
  )
})

/** Límites al millar inferior del mínimo y al millar superior del máximo. */
function thousandDomain(points: SeriesPoint[]): { min: number; max: number } {
  if (points.length === 0) return { min: 0, max: 1000 }
  const dataMin = Math.min(...points.map((point) => point.value))
  const dataMax = Math.max(...points.map((point) => point.value))
  let min = Math.floor(dataMin / 1000) * 1000
  let max = Math.ceil(dataMax / 1000) * 1000
  if (max <= min) {
    min -= 1000
    max += 1000
  }
  return { min, max }
}

function totalOf(points: SeriesPoint[], mode: 'sum' | 'level'): number {
  if (points.length === 0) return 0
  if (mode === 'level') return points[points.length - 1].value
  return points.reduce((sum, point) => sum + point.value, 0)
}
