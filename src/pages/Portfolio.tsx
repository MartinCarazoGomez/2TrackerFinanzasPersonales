import { useEffect, useMemo, useState } from 'react'
import { AddActivoModal } from '../components/AddActivoModal'
import { usePortfolio } from '../context/PortfolioContext'
import { useLiveQuotes } from '../hooks/useLiveQuotes'
import { usePortfolioSheet } from '../hooks/usePortfolioSheet'
import type { SheetHolding } from '../data/portfolioSheet'
import { APP_NAME, APP_STORAGE_PREFIX } from '../lib/appName'
import {
  convertAmount,
  DISPLAY_CURRENCIES,
  getRates,
  type DisplayCurrency,
} from '../lib/fx'
import {
  TIPO_LABELS,
  type ActivoTipo,
  type Holding,
} from '../types/portfolio'
import './Movimientos.css'
import './Portfolio.css'

function isSheet(h: Holding): h is SheetHolding {
  return (h as SheetHolding).origen === 'sheets'
}

type PortfolioFilter =
  | 'todo'
  | 'cash'
  | 'acciones'
  | 'cash-acciones'
  | 'cripto'

const FILTERS: { id: PortfolioFilter; label: string }[] = [
  { id: 'todo', label: 'Todo' },
  { id: 'cash', label: 'Solo cash' },
  { id: 'acciones', label: 'Acciones' },
  { id: 'cash-acciones', label: 'Cash + acciones' },
  { id: 'cripto', label: 'Criptomonedas' },
]

const ACCIONES_TIPOS: ActivoTipo[] = ['accion', 'etf', 'indice', 'bono', 'otro']

function matchesFilter(h: Holding, filter: PortfolioFilter): boolean {
  switch (filter) {
    case 'todo':
      return true
    case 'cash':
      return h.tipo === 'divisa'
    case 'acciones':
      return ACCIONES_TIPOS.includes(h.tipo)
    case 'cash-acciones':
      return h.tipo === 'divisa' || ACCIONES_TIPOS.includes(h.tipo)
    case 'cripto':
      return h.tipo === 'crypto'
    default:
      return true
  }
}

function formatValor(amount: number, moneda: string): string {
  try {
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: moneda.length === 3 ? moneda : 'EUR',
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${amount.toLocaleString('es-ES', { maximumFractionDigits: 2 })} ${moneda}`
  }
}

function formatPrice(amount: number, moneda: string): string {
  const digits = amount >= 100 ? 2 : amount >= 1 ? 4 : 6
  try {
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: moneda.length === 3 ? moneda : 'USD',
      maximumFractionDigits: digits,
    }).format(amount)
  } catch {
    return `${amount.toLocaleString('es-ES', { maximumFractionDigits: digits })} ${moneda}`
  }
}

function formatUnits(n: number): string {
  return n.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 8,
  })
}

function readDisplayCurrency(): DisplayCurrency {
  try {
    const stored = localStorage.getItem(`${APP_STORAGE_PREFIX}-display-currency`)
    if (
      stored &&
      (DISPLAY_CURRENCIES as readonly string[]).includes(stored)
    ) {
      return stored as DisplayCurrency
    }
  } catch {
    /* ignore */
  }
  return 'EUR'
}

export function Portfolio() {
  const { holdings, addHolding, removeHolding } = usePortfolio()
  const sheet = usePortfolioSheet()
  const [modalOpen, setModalOpen] = useState(false)
  const [filter, setFilter] = useState<PortfolioFilter>('todo')
  const [displayCurrency, setDisplayCurrency] =
    useState<DisplayCurrency>(readDisplayCurrency)
  const [rates, setRates] = useState<Record<string, number>>({ EUR: 1 })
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
  const { quotes, tickAt } = useLiveQuotes(manual)

  useEffect(() => {
    let cancelled = false
    void getRates(displayCurrency).then((c) => {
      if (!cancelled) setRates(c.rates)
    })
    const id = window.setInterval(() => {
      void getRates(displayCurrency).then((c) => {
        if (!cancelled) setRates(c.rates)
      })
    }, 30_000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [displayCurrency])

  function onCurrencyChange(code: DisplayCurrency) {
    setDisplayCurrency(code)
    try {
      localStorage.setItem(`${APP_STORAGE_PREFIX}-display-currency`, code)
    } catch {
      /* ignore */
    }
  }

  const filtered = useMemo(
    () => allHoldings.filter((h) => matchesFilter(h, filter)),
    [allHoldings, filter],
  )

  const grouped = useMemo(() => {
    const order = [
      'divisa',
      'accion',
      'etf',
      'indice',
      'bono',
      'crypto',
      'otro',
    ] as const
    return order
      .map((tipo) => ({
        tipo,
        items: filtered.filter((h) => h.tipo === tipo),
      }))
      .filter((g) => g.items.length > 0)
  }, [filtered])

  const filterLabel =
    FILTERS.find((f) => f.id === filter)?.label ?? 'Todo'

  const totalDisplay = useMemo(() => {
    let sum = 0
    let hasAny = false
    for (const h of filtered) {
      if (isSheet(h)) {
        sum += convertAmount(h.valorEur, 'EUR', displayCurrency, rates, displayCurrency)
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
          displayCurrency,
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
        displayCurrency,
      )
      hasAny = true
    }
    return hasAny ? sum : null
  }, [filtered, quotes, rates, displayCurrency])

  const clock = new Date(tickAt).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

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
          <p className="page__lead">
            Posiciones de tu hoja de patrimonio. El valor es el de la hoja.
          </p>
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
        <label className="portfolio__fx">
          <span className="portfolio__fx-label">Divisa</span>
          <select
            value={displayCurrency}
            aria-label="Divisa de visualización"
            onChange={(e) =>
              onCurrencyChange(e.target.value as DisplayCurrency)
            }
          >
            {DISPLAY_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="portfolio__filters" role="tablist" aria-label="Vista">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={`portfolio__filter${filter === f.id ? ' is-active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {allHoldings.length > 0 ? (
        <div className="portfolio__summary">
          <div>
            <span className="portfolio__summary-label">
              Total · {filterLabel}
            </span>
            <strong>
              {totalDisplay != null
                ? formatValor(totalDisplay, displayCurrency)
                : '—'}
            </strong>
          </div>
          <p className="portfolio__live" aria-live="polite">
            {sheet.holdings.length > 0 ? 'Valor de la hoja' : `En vivo · ${clock}`}
          </p>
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
            <section key={group.tipo} className="holding-group">
              <h2>{TIPO_LABELS[group.tipo]}</h2>
              <ul className="holding-list">
                {group.items.map((h) => {
                  const fromSheet = isSheet(h)
                  const q = fromSheet ? undefined : quotes[h.id]
                  const unitNative =
                    h.tipo === 'divisa' ? 1 : (q?.price ?? h.precioMedio)
                  const nativeCurrency =
                    h.tipo === 'divisa'
                      ? h.symbol.toUpperCase()
                      : (q?.currency ?? h.moneda)

                  const unitDisplay = fromSheet
                    ? h.cantidad > 0
                      ? convertAmount(
                          h.valorEur,
                          'EUR',
                          displayCurrency,
                          rates,
                          displayCurrency,
                        ) / h.cantidad
                      : undefined
                    : unitNative == null
                      ? undefined
                      : h.tipo === 'divisa'
                        ? convertAmount(
                            1,
                            nativeCurrency,
                            displayCurrency,
                            rates,
                            displayCurrency,
                          )
                        : convertAmount(
                            unitNative,
                            nativeCurrency,
                            displayCurrency,
                            rates,
                            displayCurrency,
                          )

                  const valorDisplay = fromSheet
                    ? convertAmount(
                        h.valorEur,
                        'EUR',
                        displayCurrency,
                        rates,
                        displayCurrency,
                      )
                    : unitNative == null
                      ? undefined
                      : h.tipo === 'divisa'
                        ? convertAmount(
                            h.cantidad,
                            nativeCurrency,
                            displayCurrency,
                            rates,
                            displayCurrency,
                          )
                        : convertAmount(
                            h.cantidad * unitNative,
                            nativeCurrency,
                            displayCurrency,
                            rates,
                            displayCurrency,
                          )

                  const change = q?.changePct
                  const changeClass =
                    change == null ? '' : change >= 0 ? 'is-up' : 'is-down'

                  return (
                    <li key={h.id} className={`holding-row${fromSheet ? ' holding-row--sheet' : ''}`}>
                      <div className="holding-row__main">
                        <span className="holding-row__symbol">{h.symbol}</span>
                        <span className="holding-row__name">{h.name}</span>
                        {unitDisplay != null ? (
                          <span className="holding-row__price">
                            <span className="holding-row__price-label">
                              Precio
                            </span>
                            {formatPrice(unitDisplay, displayCurrency)}
                            {change != null && h.tipo !== 'divisa' ? (
                              <span
                                className={`holding-row__chg ${changeClass}`}
                              >
                                {change >= 0 ? '+' : ''}
                                {change.toFixed(2)}%
                              </span>
                            ) : null}
                            {q?.source === 'simulated' &&
                            h.tipo !== 'divisa' ? (
                              <span className="holding-row__src">est.</span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="holding-row__price">
                            Cotizando…
                          </span>
                        )}
                      </div>
                      <div className="holding-row__qty">
                        <strong title="Unidades">
                          {formatUnits(h.cantidad)}{' '}
                          <span className="holding-row__units">ud.</span>
                        </strong>
                        {valorDisplay !== undefined ? (
                          <span className="holding-row__valor">
                            {formatValor(valorDisplay, displayCurrency)}
                          </span>
                        ) : (
                          <span>—</span>
                        )}
                      </div>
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
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <AddActivoModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={addHolding}
      />
    </section>
  )
}
