import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AddActivoModal, type ActivoTradeSave } from '../components/AddActivoModal'
import { DisplayCurrencySelect } from '../components/DisplayCurrencySelect'
import { HoldingLogo } from '../components/HoldingLogo'
import { usePortfolio } from '../context/PortfolioContext'
import { usePreferences } from '../context/PreferencesContext'
import { useLiveQuotes } from '../hooks/useLiveQuotes'
import { usePeriodMoves, type Move } from '../hooks/usePeriodMoves'
import { usePortfolioSheet } from '../hooks/usePortfolioSheet'
import { appendPortfolioTrade } from '../data/portfolioTradeAppend'
import type { SheetHolding } from '../data/portfolioSheet'
import { APP_NAME, APP_STORAGE_PREFIX } from '../lib/appName'
import { HIDDEN_MONEY, currencySymbol, formatMoney } from '../lib/format'
import { convertAmount } from '../lib/fx'
import type { Holding } from '../types/portfolio'
import './Movimientos.css'
import './Portfolio.css'

function isSheet(h: Holding): h is SheetHolding {
  return (h as SheetHolding).origen === 'sheets'
}

type PortfolioFilter =
  | 'todo'
  | 'cash'
  | 'volatiles'
  | 'acciones'
  | 'fondos'
  | 'private'
  | 'cripto'

const KIND_FILTERS: { id: PortfolioFilter; label: string }[] = [
  { id: 'acciones', label: 'Solo single stocks' },
  { id: 'fondos', label: 'Solo fondos' },
  { id: 'private', label: 'Solo private markets' },
  { id: 'cripto', label: 'Solo criptomonedas' },
]

const FILTER_LABELS: Record<PortfolioFilter, string> = {
  todo: 'Todo',
  cash: 'Cash',
  volatiles: 'Volátiles',
  acciones: 'Single stocks',
  fondos: 'Fondos',
  private: 'Private Markets',
  cripto: 'Cripto',
}

type MetricId =
  | 'compra-rel'
  | 'compra-abs'
  | 'dia-rel'
  | 'dia-abs'
  | 'semana-rel'
  | 'semana-abs'
  | 'mes-rel'
  | 'mes-abs'
  | 'ytd-rel'
  | 'ytd-abs'

const METRICS: { id: MetricId; label: string }[] = [
  { id: 'compra-rel', label: 'Desde la compra · %' },
  { id: 'compra-abs', label: 'Desde la compra · €' },
  { id: 'dia-rel', label: 'Hoy · %' },
  { id: 'dia-abs', label: 'Hoy · €' },
  { id: 'semana-rel', label: 'Semana · %' },
  { id: 'semana-abs', label: 'Semana · €' },
  { id: 'mes-rel', label: 'Último mes · %' },
  { id: 'mes-abs', label: 'Último mes · €' },
  { id: 'ytd-rel', label: 'Year to date · %' },
  { id: 'ytd-abs', label: 'Year to date · €' },
]

const METRIC_KEY = `${APP_STORAGE_PREFIX}-return-metric`

function readMetric(): MetricId {
  try {
    const stored = localStorage.getItem(METRIC_KEY)
    if (stored && METRICS.some((item) => item.id === stored)) return stored as MetricId
  } catch {
    /* ignore */
  }
  return 'compra-rel'
}

type Bucket = 'mercado' | 'cripto' | 'private' | 'cash'

const BUCKETS: { id: Bucket; title: string }[] = [
  { id: 'mercado', title: 'Acciones / ETF' },
  { id: 'cripto', title: 'Cripto' },
  { id: 'private', title: 'Private Markets' },
  { id: 'cash', title: 'Efectivo' },
]

function bucketOf(h: Holding): Bucket {
  if (h.tipo === 'crypto') return 'cripto'
  if (h.tipo === 'otro') return 'private'
  if (h.tipo === 'divisa') return 'cash'
  return 'mercado'
}

function formatQty(n: number, symbol: string): string {
  const digits = symbol.toUpperCase() === 'BTC' ? 3 : 1
  return n.toLocaleString('es-ES', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

function unitWord(h: Holding): string {
  if (h.symbol.toUpperCase() === 'BTC') return 'BTC'
  if (h.tipo === 'crypto') return 'unidades'
  if (h.tipo === 'otro') return 'participaciones'
  if (h.tipo === 'divisa') return h.symbol.toUpperCase()
  if (h.tipo === 'etf') return 'participaciones'
  return 'acciones'
}

function displayName(name: string, symbol: string): string {
  const cleaned = name
    .replace(/,?\s+(?:Inc\.?|Incorporated|Corp\.?|Corporation|Ltd\.?|PLC|SE)(?=\s|$)/gi, '')
    .replace(/,\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return cleaned || symbol
}

function sincePurchase(h: Holding): Move | null {
  if (!isSheet(h) || h.costeEur == null || h.costeEur <= 0) return null
  const abs = h.valorEur - h.costeEur
  return { abs, rel: abs / h.costeEur }
}

function matchesFilter(h: Holding, filter: PortfolioFilter): boolean {
  switch (filter) {
    case 'todo':
      return true
    case 'cash':
      return h.tipo === 'divisa'
    case 'volatiles':
      return h.tipo !== 'divisa'
    case 'acciones':
      return h.tipo === 'accion' || h.tipo === 'indice'
    case 'fondos':
      return h.tipo === 'etf'
    case 'private':
      return h.tipo === 'otro'
    case 'cripto':
      return h.tipo === 'crypto'
  }
}

function sectionTitle(bucket: Bucket, items: Holding[]): string {
  if (bucket !== 'mercado') {
    return BUCKETS.find((item) => item.id === bucket)?.title ?? bucket
  }
  const tipos = new Set(items.map((item) => item.tipo))
  if (tipos.size === 1 && tipos.has('etf')) return 'Fondos'
  if (![...tipos].some((tipo) => tipo === 'etf')) return 'Acciones'
  return 'Acciones / ETF'
}

export function Portfolio() {
  const { holdings, addHolding, removeHolding, updateHolding } = usePortfolio()
  const {
    currency: displayCurrency,
    rates,
    ratesBase,
    formatDisplay,
    formatEur,
    hideAmounts,
    showCents,
  } = usePreferences()
  const sheet = usePortfolioSheet()
  const [modalOpen, setModalOpen] = useState(false)
  const [tradeError, setTradeError] = useState<string | null>(null)
  const [filter, setFilter] = useState<PortfolioFilter>('volatiles')
  const moneySymbol = currencySymbol(displayCurrency)
  const sheetSymbols = useMemo(
    () => new Set(sheet.holdings.map((h) => h.symbol.toUpperCase())),
    [sheet.holdings],
  )
  const manual = useMemo(
    () => holdings.filter((h) => !sheetSymbols.has(h.symbol.toUpperCase())),
    [holdings, sheetSymbols],
  )
  const allHoldings = useMemo(
    () => [...sheet.holdings, ...manual],
    [sheet.holdings, manual],
  )
  const { quotes } = useLiveQuotes(manual)

  const filtered = useMemo(
    () => allHoldings.filter((h) => matchesFilter(h, filter)),
    [allHoldings, filter],
  )

  const [metric, setMetric] = useState<MetricId>(readMetric)
  const { moves, ready: movesReady } = usePeriodMoves(sheet.holdings)

  function onMetric(next: MetricId) {
    setMetric(next)
    try {
      localStorage.setItem(METRIC_KEY, next)
    } catch {
      /* ignore */
    }
  }

  function toggleMetricKind() {
    const span = metric.slice(0, metric.lastIndexOf('-'))
    const next = (metric.endsWith('-abs') ? `${span}-rel` : `${span}-abs`) as MetricId
    onMetric(next)
  }

  const grouped = useMemo(() => {
    return BUCKETS.map((bucket) => ({
      ...bucket,
      items: filtered
        .filter((h) => bucketOf(h) === bucket.id)
        .sort((a, b) => {
          const av = isSheet(a) ? a.valorEur : 0
          const bv = isSheet(b) ? b.valorEur : 0
          return bv - av
        }),
    })).filter((group) => group.items.length > 0)
  }, [filtered])

  const filterLabel = FILTER_LABELS[filter]
  const kindFilter = KIND_FILTERS.some((item) => item.id === filter)

  const totalDisplay = useMemo(() => {
    let sum = 0
    let hasAny = false
    for (const h of filtered) {
      if (isSheet(h)) {
        sum += convertAmount(h.valorEur, 'EUR', displayCurrency, rates, ratesBase)
        hasAny = true
        continue
      }
      const q = quotes[h.id]
      if (h.tipo === 'divisa') {
        sum += convertAmount(
          h.cantidad,
          h.symbol.toUpperCase(),
          displayCurrency,
          rates,
          ratesBase,
        )
        hasAny = true
        continue
      }
      const unitNative = q?.price ?? h.precioMedio
      if (unitNative == null) continue
      const fromCurrency = q?.currency ?? h.moneda
      sum += convertAmount(
        h.cantidad * unitNative,
        fromCurrency,
        displayCurrency,
        rates,
        ratesBase,
      )
      hasAny = true
    }
    return hasAny ? sum : null
  }, [filtered, quotes, rates, ratesBase, displayCurrency])

  return (
    <section className="page portfolio">
      <header className="portfolio__header">
        <button
          type="button"
          className="portfolio__add"
          aria-label="Añadir activo"
          onClick={() => setModalOpen(true)}
        >
          +
        </button>
        <div className="portfolio__header-text">
          <p className="page__eyebrow">{APP_NAME}</p>
          <h1>Portfolio</h1>
          <div className="movimientos__sync">
            <span className={`movimientos__sync-status is-${sheet.status}`}>
              {sheet.status === 'loading'
                ? 'Sincronizando hoja…'
                : sheet.status === 'error'
                  ? (sheet.error ?? 'No se pudo leer la hoja')
                  : sheet.fetchedAt
                    ? `Hoja de patrimonio · ${new Date(sheet.fetchedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
                    : 'Hoja de patrimonio'}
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
        </div>
        <DisplayCurrencySelect
          id="portfolio-display-currency"
          className="display-fx--stretch"
        />
      </header>

      <div className="portfolio__filters" role="tablist" aria-label="Vista">
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'todo'}
          className={`portfolio__filter${filter === 'todo' ? ' is-active' : ''}`}
          onClick={() => setFilter('todo')}
        >
          Todo
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'cash'}
          className={`portfolio__filter${filter === 'cash' ? ' is-active' : ''}`}
          onClick={() => setFilter('cash')}
        >
          Cash
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'volatiles'}
          className={`portfolio__filter${filter === 'volatiles' ? ' is-active' : ''}`}
          onClick={() => setFilter('volatiles')}
        >
          Volátiles
        </button>
        <select
          className={`portfolio__filter portfolio__kind${kindFilter ? ' is-active' : ''}`}
          aria-label="Tipo de activo"
          value={kindFilter ? filter : 'tipo'}
          onChange={(e) => setFilter(e.target.value as PortfolioFilter)}
        >
          <option value="tipo" disabled>
            Tipo
          </option>
          {KIND_FILTERS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {allHoldings.length > 0 ? (
        <div className="portfolio__summary">
          <div>
            <span className="portfolio__summary-label">
              Total · {filterLabel}
            </span>
            <strong>
              {totalDisplay != null
                ? formatDisplay(totalDisplay)
                : '—'}
            </strong>
          </div>
        </div>
      ) : null}

      {allHoldings.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ◇
          </div>
          <h2>{sheet.status === 'loading' ? 'Leyendo la hoja…' : 'Portfolio vacío'}</h2>
          <p>
            {sheet.status === 'error'
              ? (sheet.error ?? 'No se pudo leer la hoja de patrimonio.')
              : 'Las posiciones salen de la hoja de patrimonio. También puedes pulsar + para añadir una a mano.'}
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ◇
          </div>
          <h2>Nada en esta vista</h2>
          <p>Cambia el filtro o añade activos de este tipo.</p>
        </div>
      ) : (
        <div className="holding-groups">
          {grouped.map((group) => (
            <section key={group.id} className="holding-group">
              <div className="holding-group__head">
                <h2>{sectionTitle(group.id, group.items)}</h2>
                {group.id === 'mercado' ||
                (group.id === grouped[0]?.id && !grouped.some((item) => item.id === 'mercado')) ? (
                  <label className="return-metric">
                    <span className="return-metric__label">Retorno</span>
                    <select
                      value={metric}
                      aria-label="Tipo de retorno"
                      onChange={(e) => onMetric(e.target.value as MetricId)}
                    >
                      {METRICS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label.replace('€', moneySymbol)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
              <ul className="holding-list">
                {group.items.map((h) => {
                  const fromSheet = isSheet(h)
                  const q = fromSheet ? undefined : quotes[h.id]
                  const valorOrigen = fromSheet
                    ? h.valorOrigen
                    : q?.price != null
                      ? h.cantidad * q.price
                      : h.precioMedio != null
                        ? h.cantidad * h.precioMedio
                        : null
                  const valorEur = fromSheet
                    ? h.valorEur
                    : valorOrigen != null
                      ? convertAmount(
                          valorOrigen,
                          q?.currency || h.moneda,
                          'EUR',
                          rates,
                          ratesBase,
                        )
                      : null
                  const moneyText = (amount: number | null, currency: string) =>
                    amount == null
                      ? '—'
                      : hideAmounts
                        ? HIDDEN_MONEY
                        : formatMoney(amount, { currency, cents: showCents })
                  const kind = metric.endsWith('-abs') ? 'abs' : 'rel'
                  const span = metric.slice(0, metric.lastIndexOf('-'))
                  const waiting = span !== 'compra' && fromSheet && !movesReady
                  const move =
                    span === 'compra'
                      ? sincePurchase(h)
                      : fromSheet
                        ? (moves[h.id]?.[span as 'dia' | 'semana' | 'mes' | 'ytd'] ?? null)
                        : null
                  const shownAbs =
                    move == null
                      ? null
                      : convertAmount(move.abs, 'EUR', displayCurrency, rates, ratesBase)
                  const quiet = shownAbs != null && Math.abs(shownAbs) < 0.005
                  const signedAbs = quiet || shownAbs == null ? 0 : shownAbs
                  const signedRel = quiet || move == null ? 0 : move.rel
                  const dir = shownAbs == null || quiet ? 'flat' : signedAbs > 0 ? 'up' : 'down'
                  const returnText = waiting
                    ? '…'
                    : shownAbs == null
                      ? '—'
                      : hideAmounts
                        ? '••••'
                        : kind === 'abs'
                          ? `${signedAbs > 0 ? '+' : ''}${formatDisplay(signedAbs)}`
                          : `${signedRel > 0 ? '+' : ''}${(signedRel * 100).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`

                  return (
                    <li key={h.id} className="holding-card">
                      <Link
                        className="holding-card__open"
                        to={`/portfolio/${encodeURIComponent(h.id)}`}
                      >
                        <HoldingLogo symbol={h.symbol} tipo={h.tipo} name={h.name} />
                        <div className="holding-card__body">
                          <div className="holding-card__top">
                            <strong className="holding-card__name">
                              {displayName(h.name, h.symbol)}
                            </strong>
                            <span className="holding-card__values">
                              <span className="holding-card__origin">
                                {moneyText(valorOrigen, h.moneda)}
                              </span>
                              <span className="holding-card__euro">
                                {valorEur == null ? '—' : formatEur(valorEur)}
                              </span>
                            </span>
                          </div>
                          <span className="holding-card__qtyline">
                            <span className="holding-card__qty">
                              {formatQty(h.cantidad, h.symbol)}
                            </span>{' '}
                            <span className="holding-card__unit">{unitWord(h)}</span>
                          </span>
                        </div>
                      </Link>
                      <div className="holding-card__side">
                        <button
                          type="button"
                          className={`holding-card__return is-${dir}`}
                          aria-label={
                            kind === 'abs'
                              ? 'Ver el retorno en porcentaje'
                              : 'Ver el retorno en importe'
                          }
                          onClick={toggleMetricKind}
                        >
                          {returnText}
                        </button>
                        {fromSheet ? null : (
                          <button
                            type="button"
                            className="holding-row__remove"
                            aria-label={`Eliminar ${h.name}`}
                            onClick={() => removeHolding(h.id)}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      {tradeError ? (
        <p className="portfolio-trade-error" role="alert">
          {tradeError}
        </p>
      ) : null}

      <AddActivoModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        holdings={allHoldings}
        onSave={async (trade: ActivoTradeSave) => {
          setTradeError(null)
          const result = await appendPortfolioTrade(trade)
          if (result.ok) {
            await sheet.refresh()
            return
          }
          if (result.skipped) {
            const sym = trade.symbol.toUpperCase()
            const existing = holdings.find(
              (h) =>
                h.symbol.toUpperCase() === sym &&
                !(h as SheetHolding).origen,
            )
            if (existing) {
              const nextQty =
                trade.tipo === 'Venta'
                  ? Math.max(0, existing.cantidad - trade.cantidad)
                  : existing.cantidad + trade.cantidad
              const prevCost =
                (existing.precioMedio ?? trade.precioUnitario) *
                existing.cantidad
              const delta = trade.precioUnitario * trade.cantidad
              const nextCost =
                trade.tipo === 'Venta'
                  ? existing.cantidad > 0
                    ? prevCost * (nextQty / existing.cantidad)
                    : 0
                  : prevCost + delta
              updateHolding(existing.id, {
                cantidad: nextQty,
                precioMedio: nextQty > 0 ? nextCost / nextQty : undefined,
                moneda: trade.divisa,
                nota: trade.notas,
              })
            } else if (trade.tipo === 'Compra') {
              addHolding({
                symbol: trade.symbol,
                name: trade.name,
                tipo: trade.activoTipo,
                cantidad: trade.cantidad,
                precioMedio: trade.precioUnitario,
                moneda: trade.divisa,
                nota: trade.notas,
              })
            }
            setTradeError(
              'Operación guardada solo en este dispositivo (configura Apps Script en Ajustes para escribir en la hoja).',
            )
            return
          }
          throw new Error(result.error)
        }}
      />
    </section>
  )
}
