import { useMemo, useState } from 'react'
import { AddActivoModal } from '../components/AddActivoModal'
import { usePortfolio } from '../context/PortfolioContext'
import { APP_NAME } from '../lib/appName'
import { TIPO_LABELS } from '../types/portfolio'
import './Portfolio.css'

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

export function Portfolio() {
  const { holdings, addHolding, removeHolding } = usePortfolio()
  const [modalOpen, setModalOpen] = useState(false)

  const grouped = useMemo(() => {
    const order = [
      'accion',
      'etf',
      'indice',
      'crypto',
      'bono',
      'divisa',
      'otro',
    ] as const
    return order
      .map((tipo) => ({
        tipo,
        items: holdings.filter((h) => h.tipo === tipo),
      }))
      .filter((g) => g.items.length > 0)
  }, [holdings])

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
        <div>
          <p className="page__eyebrow">{APP_NAME}</p>
          <h1>Portfolio</h1>
          <p className="page__lead">
            Acciones, índices, criptos, divisas y el resto de tus carteras.
          </p>
        </div>
      </header>

      {holdings.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ◇
          </div>
          <h2>Portfolio vacío</h2>
          <p>
            Pulsa + para buscar un activo (p. ej. Apple, S&P 500, Bitcoin) y
            añadirlo.
          </p>
        </div>
      ) : (
        <div className="holding-groups">
          {grouped.map((group) => (
            <section key={group.tipo} className="holding-group">
              <h2>{TIPO_LABELS[group.tipo]}</h2>
              <ul className="holding-list">
                {group.items.map((h) => {
                  const valor =
                    h.precioMedio !== undefined
                      ? h.cantidad * h.precioMedio
                      : undefined
                  return (
                    <li key={h.id} className="holding-row">
                      <div className="holding-row__main">
                        <span className="holding-row__symbol">{h.symbol}</span>
                        <span className="holding-row__name">{h.name}</span>
                      </div>
                      <div className="holding-row__qty">
                        <strong>
                          {h.cantidad.toLocaleString('es-ES', {
                            maximumFractionDigits: 8,
                          })}
                        </strong>
                        {valor !== undefined ? (
                          <span>≈ {formatValor(valor, h.moneda)}</span>
                        ) : (
                          <span>{h.moneda}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="holding-row__remove"
                        aria-label={`Eliminar ${h.name}`}
                        onClick={() => removeHolding(h.id)}
                      >
                        ×
                      </button>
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
