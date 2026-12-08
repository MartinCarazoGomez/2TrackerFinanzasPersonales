import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import {
  guessMercado,
  isOwnedSearchItem,
  loadCatalog,
  searchActivosConCartera,
  type SearchActivoItem,
} from '../data/searchActivos'
import type {
  PortfolioTradeInput,
  TradeTipo,
} from '../data/portfolioTradeAppend'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'
import { convertAmount, getRates } from '../lib/fx'
import { parseDecimal } from '../lib/parseNumber'
import type { CatalogActivo, Holding } from '../types/portfolio'
import { TIPO_LABELS, type ActivoTipo } from '../types/portfolio'
import './AddMovimientoModal.css'
import './AddActivoModal.css'

export type ActivoTradeSave = PortfolioTradeInput & {
  /** Si true, también se puede guardar en localStorage como fallback. */
  localFallback?: boolean
}

type Props = {
  open: boolean
  onClose: () => void
  holdings: Holding[]
  onSave: (data: ActivoTradeSave) => void | Promise<void>
}

type Step = 'buscar' | 'detalle'

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function AddActivoModal({ open, onClose, holdings, onSave }: Props) {
  const titleId = useId()
  useBodyScrollLock(open)
  const [catalog, setCatalog] = useState<CatalogActivo[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState('')
  const [step, setStep] = useState<Step>('buscar')
  const [selected, setSelected] = useState<SearchActivoItem | null>(null)
  const [customMode, setCustomMode] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customSymbol, setCustomSymbol] = useState('')
  const [customTipo, setCustomTipo] = useState<ActivoTipo>('accion')
  const [tradeTipo, setTradeTipo] = useState<TradeTipo>('Compra')
  const [cantidad, setCantidad] = useState('')
  const [precioUnitario, setPrecioUnitario] = useState('')
  const [moneda, setMoneda] = useState('EUR')
  const [broker, setBroker] = useState('')
  const [mercado, setMercado] = useState('')
  const [fecha, setFecha] = useState(todayIso)
  const [nota, setNota] = useState('')
  const [fxHint, setFxHint] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setStep('buscar')
    setSelected(null)
    setCustomMode(false)
    setCustomName('')
    setCustomSymbol('')
    setCustomTipo('accion')
    setTradeTipo('Compra')
    setCantidad('')
    setPrecioUnitario('')
    setMoneda('EUR')
    setBroker('')
    setMercado('')
    setFecha(todayIso())
    setNota('')
    setError(null)
    setSaving(false)
    setFxHint(null)

    if (catalog.length === 0) {
      setLoading(true)
      loadCatalog()
        .then(setCatalog)
        .catch(() => setError('No se pudo cargar el catálogo de activos.'))
        .finally(() => setLoading(false))
    }
  }, [open, catalog.length])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open || step !== 'detalle') return
    const code = moneda.trim().toUpperCase() || 'EUR'
    if (code === 'EUR') {
      setFxHint(1)
      return
    }
    let cancelled = false
    void getRates('EUR').then((c) => {
      if (cancelled) return
      const eurPerUnit = convertAmount(1, code, 'EUR', c.rates, 'EUR')
      setFxHint(Number.isFinite(eurPerUnit) ? eurPerUnit : null)
    })
    return () => {
      cancelled = true
    }
  }, [open, step, moneda])

  const results = useMemo(
    () => searchActivosConCartera(catalog, query, holdings, 30),
    [catalog, query, holdings],
  )

  if (!open) return null

  function applyOwnedDefaults(item: SearchActivoItem) {
    if (isOwnedSearchItem(item)) {
      setMoneda(item.moneda || 'EUR')
      setMercado(item.mercado || guessMercado(item.type, item.symbol))
      setBroker(item.broker || '')
      setTradeTipo('Compra')
      return
    }
    if (item.type === 'divisa') {
      setMoneda(item.symbol)
    } else {
      setMoneda('EUR')
    }
    setMercado(guessMercado(item.type, item.symbol))
    setBroker('')
  }

  function pick(item: SearchActivoItem) {
    setSelected(item)
    setCustomMode(false)
    setStep('detalle')
    applyOwnedDefaults(item)
    setCantidad('')
    setPrecioUnitario('')
  }

  function startCustom() {
    setCustomMode(true)
    setSelected(null)
    setCustomName(query.trim())
    setCustomSymbol(query.trim().slice(0, 12).toUpperCase())
    setStep('detalle')
    setMoneda('EUR')
    setMercado('EE. UU.')
    setBroker('')
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    const qty = parseDecimal(cantidad)
    if (!Number.isFinite(qty) || qty <= 0) return

    const precio = parseDecimal(precioUnitario)
    if (!Number.isFinite(precio) || precio < 0) return

    const tipo: ActivoTipo = customMode
      ? customTipo
      : selected
        ? selected.type
        : 'accion'
    const symbol = customMode
      ? customSymbol.trim().toUpperCase()
      : selected?.symbol ?? ''
    const name = customMode ? customName.trim() : selected?.name ?? ''
    if (!symbol || !name) return

    const divisa = moneda.trim().toUpperCase() || 'EUR'
    const tipoCambioEur =
      divisa === 'EUR' ? 1 : fxHint != null && Number.isFinite(fxHint) ? fxHint : 1

    const payload: ActivoTradeSave = {
      tipo: tradeTipo,
      symbol,
      name,
      activoTipo: tipo,
      mercado: mercado.trim() || guessMercado(tipo, symbol),
      broker: broker.trim() || '—',
      divisa,
      cantidad: qty,
      precioUnitario: precio,
      fecha: fecha || todayIso(),
      notas: nota.trim() || undefined,
      tipoCambioEur,
    }

    setSaving(true)
    setError(null)
    try {
      await onSave(payload)
      onClose()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar la operación',
      )
    } finally {
      setSaving(false)
    }
  }

  const ownedSelected = selected && isOwnedSearchItem(selected) ? selected : null

  return (
    <div className="modal-root" role="presentation">
      <button
        type="button"
        className="modal-backdrop"
        aria-label="Cerrar"
        onClick={onClose}
      />
      <div
        className="modal-panel activo-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="modal-panel__header">
          <h2 id={titleId}>
            {step === 'buscar' ? 'Compra / venta' : tradeTipo}
          </h2>
          <button type="button" className="modal-close" onClick={onClose}>
            ×
          </button>
        </header>

        {step === 'buscar' ? (
          <div className="activo-search">
            <label className="field">
              <span>Buscar activo</span>
              <input
                type="search"
                autoFocus
                placeholder="Tus posiciones primero, luego el catálogo…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>

            {loading ? <p className="activo-status">Cargando catálogo…</p> : null}
            {error ? <p className="activo-status activo-status--err">{error}</p> : null}

            {!query.trim() && results.length > 0 ? (
              <p className="activo-hint">Tus posiciones abiertas</p>
            ) : null}

            <ul className="activo-results" role="listbox">
              {results.map((item) => {
                const owned = isOwnedSearchItem(item)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={
                        owned
                          ? 'activo-result activo-result--owned'
                          : 'activo-result'
                      }
                      onClick={() => pick(item)}
                    >
                      <span className="activo-result__symbol">{item.symbol}</span>
                      <span className="activo-result__meta">
                        <span className="activo-result__name">{item.name}</span>
                        <span className="activo-result__type">
                          {owned ? (
                            <>
                              En cartera · {item.cantidad} · {item.moneda}
                            </>
                          ) : (
                            <>
                              {TIPO_LABELS[item.type]}
                              {item.source === 'sp500' ? ' · S&P 500' : ''}
                              {item.notes ? ` · ${item.notes}` : ''}
                            </>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            {query.trim() ? (
              <button
                type="button"
                className="activo-custom-btn"
                onClick={startCustom}
              >
                Añadir “{query.trim()}” como activo personalizado
              </button>
            ) : results.length === 0 ? (
              <p className="activo-hint">
                Escribe un ticker o nombre para buscar en el catálogo, o añade un
                activo nuevo.
              </p>
            ) : (
              <p className="activo-hint">
                Escribe para buscar más tickers en el catálogo.
              </p>
            )}
          </div>
        ) : (
          <form className="modal-form" onSubmit={(e) => void handleSave(e)}>
            <button
              type="button"
              className="activo-back"
              onClick={() => setStep('buscar')}
            >
              ← Cambiar activo
            </button>

            {customMode ? (
              <>
                <label className="field">
                  <span>Nombre</span>
                  <input
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span>Símbolo</span>
                  <input
                    value={customSymbol}
                    onChange={(e) => setCustomSymbol(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span>Tipo</span>
                  <select
                    value={customTipo}
                    onChange={(e) =>
                      setCustomTipo(e.target.value as ActivoTipo)
                    }
                  >
                    {(Object.keys(TIPO_LABELS) as ActivoTipo[]).map((t) => (
                      <option key={t} value={t}>
                        {TIPO_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : selected ? (
              <div className="activo-selected">
                <strong>{selected.symbol}</strong>
                <span>{selected.name}</span>
                <span className="activo-selected__type">
                  {TIPO_LABELS[selected.type]}
                  {ownedSelected
                    ? ` · En cartera: ${ownedSelected.cantidad} ${ownedSelected.moneda}`
                    : ''}
                </span>
              </div>
            ) : null}

            <label className="field">
              <span>Operación</span>
              <select
                value={tradeTipo}
                onChange={(e) => setTradeTipo(e.target.value as TradeTipo)}
              >
                <option value="Compra">Compra</option>
                <option value="Venta">Venta</option>
              </select>
            </label>

            <label className="field">
              <span>Fecha</span>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Cantidad</span>
              <input
                type="text"
                inputMode="decimal"
                required
                autoFocus
                placeholder="Ej. 3,42"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Precio unitario (divisa original)</span>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder="0,00"
                value={precioUnitario}
                onChange={(e) => setPrecioUnitario(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Divisa original</span>
              <input
                value={moneda}
                onChange={(e) => setMoneda(e.target.value.toUpperCase())}
                maxLength={6}
                required
              />
            </label>
            <p className="activo-field-hint">
              Misma divisa que en la tabla de posiciones
              {fxHint != null && moneda.toUpperCase() !== 'EUR'
                ? ` · FX ≈ ${fxHint.toFixed(4)} EUR`
                : moneda.toUpperCase() === 'EUR'
                  ? ' · FX 1,0000'
                  : ''}
              .
            </p>

            <label className="field">
              <span>Broker</span>
              <input
                value={broker}
                onChange={(e) => setBroker(e.target.value)}
                placeholder="Revolut, Trade Republic…"
              />
            </label>

            <label className="field">
              <span>Mercado</span>
              <input
                value={mercado}
                onChange={(e) => setMercado(e.target.value)}
                placeholder="EE. UU., Europa…"
              />
            </label>

            <label className="field">
              <span>Nota (opcional)</span>
              <input
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                maxLength={120}
              />
            </label>

            {error ? (
              <p className="activo-status activo-status--err">{error}</p>
            ) : null}

            <button type="submit" className="modal-submit" disabled={saving}>
              {saving
                ? 'Guardando…'
                : tradeTipo === 'Venta'
                  ? 'Registrar venta'
                  : 'Registrar compra'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
