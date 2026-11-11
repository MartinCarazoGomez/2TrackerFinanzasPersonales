import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { loadCatalog, searchActivos } from '../data/searchActivos'
import { useBodyScrollLock } from '../hooks/useBodyScrollLock'
import { parseDecimal } from '../lib/parseNumber'
import type { CatalogActivo } from '../types/portfolio'
import { TIPO_LABELS, type ActivoTipo } from '../types/portfolio'
import './AddMovimientoModal.css'
import './AddActivoModal.css'

type Props = {
  open: boolean
  onClose: () => void
  onSave: (data: {
    symbol: string
    name: string
    tipo: ActivoTipo
    cantidad: number
    precioMedio?: number
    moneda: string
    nota?: string
  }) => void
}

type Step = 'buscar' | 'detalle'

export function AddActivoModal({ open, onClose, onSave }: Props) {
  const titleId = useId()
  useBodyScrollLock(open)
  const [catalog, setCatalog] = useState<CatalogActivo[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [step, setStep] = useState<Step>('buscar')
  const [selected, setSelected] = useState<CatalogActivo | null>(null)
  const [customMode, setCustomMode] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customSymbol, setCustomSymbol] = useState('')
  const [customTipo, setCustomTipo] = useState<ActivoTipo>('otro')
  const [cantidad, setCantidad] = useState('')
  const [precioMedio, setPrecioMedio] = useState('')
  const [moneda, setMoneda] = useState('EUR')
  const [nota, setNota] = useState('')

  useEffect(() => {
    if (!open) return
    setQuery('')
    setStep('buscar')
    setSelected(null)
    setCustomMode(false)
    setCustomName('')
    setCustomSymbol('')
    setCustomTipo('otro')
    setCantidad('')
    setPrecioMedio('')
    setMoneda('EUR')
    setNota('')
    setError(null)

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

  const results = useMemo(
    () => searchActivos(catalog, query, 30),
    [catalog, query],
  )

  if (!open) return null

  function pick(item: CatalogActivo) {
    setSelected(item)
    setCustomMode(false)
    setStep('detalle')
    if (item.type === 'divisa') {
      setMoneda(item.symbol)
      setCantidad('')
    }
  }

  function startCustom() {
    setCustomMode(true)
    setSelected(null)
    setCustomName(query.trim())
    setCustomSymbol(query.trim().slice(0, 12).toUpperCase())
    setStep('detalle')
  }

  function handleSave(e: FormEvent) {
    e.preventDefault()
    const qty = parseDecimal(cantidad)
    if (!Number.isFinite(qty) || qty <= 0) return

    const precio = precioMedio.trim()
      ? parseDecimal(precioMedio)
      : undefined
    if (precio !== undefined && (!Number.isFinite(precio) || precio < 0)) return

    if (customMode) {
      if (!customName.trim() || !customSymbol.trim()) return
      onSave({
        symbol: customSymbol.trim().toUpperCase(),
        name: customName.trim(),
        tipo: customTipo,
        cantidad: qty,
        precioMedio: precio,
        moneda,
        nota: nota.trim() || undefined,
      })
    } else if (selected) {
      onSave({
        symbol: selected.symbol,
        name: selected.name,
        tipo: selected.type,
        cantidad: qty,
        precioMedio: precio,
        moneda,
        nota: nota.trim() || undefined,
      })
    }
    onClose()
  }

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
            {step === 'buscar' ? 'Buscar activo' : 'Cantidad'}
          </h2>
          <button type="button" className="modal-close" onClick={onClose}>
            ×
          </button>
        </header>

        {step === 'buscar' ? (
          <div className="activo-search">
            <label className="field">
              <span>Empresa, índice, cripto, divisa…</span>
              <input
                type="search"
                autoFocus
                placeholder="Ej. Apple, S&P 500, Bitcoin, EUR"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>

            {loading ? <p className="activo-status">Cargando catálogo…</p> : null}
            {error ? <p className="activo-status activo-status--err">{error}</p> : null}

            <ul className="activo-results" role="listbox">
              {results.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="activo-result"
                    onClick={() => pick(item)}
                  >
                    <span className="activo-result__symbol">{item.symbol}</span>
                    <span className="activo-result__meta">
                      <span className="activo-result__name">{item.name}</span>
                      <span className="activo-result__type">
                        {TIPO_LABELS[item.type]}
                        {item.source === 'sp500' ? ' · S&P 500' : ''}
                        {item.notes ? ` · ${item.notes}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {query.trim() ? (
              <button
                type="button"
                className="activo-custom-btn"
                onClick={startCustom}
              >
                Añadir “{query.trim()}” como activo personalizado
              </button>
            ) : (
              <p className="activo-hint">
                Catálogo local: empresas del S&P 500, variantes del índice S&P
                500 (SPY, VOO, IVV…), criptos, divisas y bonos. Escribe para
                filtrar.
              </p>
            )}
          </div>
        ) : (
          <form className="modal-form" onSubmit={handleSave}>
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
                </span>
              </div>
            ) : null}

            <label className="field">
              <span>
                {selected?.type === 'divisa' || customTipo === 'divisa'
                  ? 'Cantidad (unidades de divisa, admite decimales)'
                  : 'Unidades (admite decimales, p. ej. 3,42)'}
              </span>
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
            <p className="activo-field-hint">
              El valor del portfolio se calcula: unidades × precio actual de
              mercado.
            </p>

            <label className="field">
              <span>Precio de compra medio (opcional, histórico)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={precioMedio}
                onChange={(e) => setPrecioMedio(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Divisa de valoración</span>
              <input
                value={moneda}
                onChange={(e) => setMoneda(e.target.value.toUpperCase())}
                maxLength={6}
                required
              />
            </label>

            <label className="field">
              <span>Nota (opcional)</span>
              <input
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                maxLength={80}
              />
            </label>

            <button type="submit" className="modal-submit">
              Añadir al portfolio
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
