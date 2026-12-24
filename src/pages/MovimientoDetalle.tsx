import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { SiNoToggle } from '../components/SiNoToggle'
import { useMovimientos } from '../context/MovimientosContext'
import { usePreferences } from '../context/PreferencesContext'
import { getCategoriaMeta, resolveMovimientoIcon } from '../data/categorias'
import { APP_NAME } from '../lib/appName'
import { formatFecha, formatMoney } from '../lib/format'
import { formatMovimientoLine } from '../lib/movimientoLabel'
import {
  clasificarTipoMovimiento,
  efectoCajaMovimiento,
} from '../types/movimientos'
import './MovimientoDetalle.css'

export function MovimientoDetalle() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const {
    getMovimiento,
    addPersona,
    removePersona,
    updatePersona,
    removeMovimiento,
  } = useMovimientos()
  const { formatEur, hideAmounts, showCents } = usePreferences()
  const [nombre, setNombre] = useState('')

  const movimiento = id ? getMovimiento(id) : undefined
  if (!id || !movimiento) {
    return <Navigate to="/" replace />
  }

  const movimientoId = movimiento.id
  const meta = getCategoriaMeta(movimiento.tipo, movimiento.categoria)
  const Icon = resolveMovimientoIcon({
    tipo: movimiento.tipo,
    categoria: movimiento.categoria,
    merchant: movimiento.merchant,
    description: movimiento.description,
    subcategory: movimiento.subcategory,
    detail: movimiento.detail,
    categoryGroup: movimiento.categoryGroup,
  })
  const kind = efectoCajaMovimiento(movimiento)
  const sheetKind = clasificarTipoMovimiento(movimiento)
  const isTransfer = kind === 'transferencia'
  const isDeuda = sheetKind === 'deuda'
  const isGasto = sheetKind === 'gasto'
  const personas = movimiento.personas ?? []
  const line = formatMovimientoLine({
    merchant: movimiento.merchant,
    description: movimiento.description,
    paymentMethod: movimiento.paymentMethod,
    categoryGroup: movimiento.categoryGroup,
    subcategory: movimiento.subcategory,
    detail: movimiento.detail,
    transferFrom: movimiento.transferFrom,
    transferTo: movimiento.transferTo,
    fechaPago: movimiento.fecha,
    fechaDevengo: movimiento.fechaDevengo,
    spreadOverTime: movimiento.spreadOverTime,
  })
  const amountClass = isTransfer
    ? 'detalle__amount--transferencia'
    : kind === 'gasto'
      ? 'detalle__amount--gasto'
      : 'detalle__amount--ingreso'
  const amountLabel = isTransfer
    ? formatEur(movimiento.cantidad)
    : `${kind === 'gasto' ? '−' : '+'}${formatEur(movimiento.cantidad)}`

  function handleAddPersona(e: FormEvent) {
    e.preventDefault()
    if (!nombre.trim()) return
    addPersona(movimientoId, nombre)
    setNombre('')
  }

  return (
    <section className="page detalle">
      <Link to="/" className="detalle__back">
        ← Volver
      </Link>

      <header className="detalle__header">
        <div className={`detalle__icon detalle__icon--${kind}`}>
          <Icon />
        </div>
        <div>
          <p className="page__eyebrow">
            {APP_NAME} ·{' '}
            {isTransfer ? 'Transferencia' : isDeuda ? 'Deuda' : meta.label}
          </p>
          <h1 className={amountClass}>{amountLabel}</h1>
          {line ? <p className="detalle__line">{line}</p> : null}
          <p className="detalle__meta">
            Pagado{' '}
            <time dateTime={movimiento.fecha}>
              {formatFecha(movimiento.fecha)}
            </time>
            {!hideAmounts && movimiento.currency && movimiento.currency !== 'EUR'
              ? ` · ${movimiento.currency}`
              : null}
            {!hideAmounts &&
            movimiento.originalAmount != null &&
            movimiento.currency &&
            movimiento.currency !== 'EUR'
              ? ` (${formatMoney(movimiento.originalAmount, {
                  currency: movimiento.currency,
                  cents: showCents,
                })})`
              : null}
          </p>
          {movimiento.spreadOverTime &&
          movimiento.startDate &&
          movimiento.endDate ? (
            <p className="detalle__meta">
              Prorrateo: {formatFecha(movimiento.startDate)} →{' '}
              {formatFecha(movimiento.endDate)}
              {movimiento.daysRule === 'weekdays_only'
                ? ' · laborables'
                : ' · todos los días'}
            </p>
          ) : null}
        </div>
      </header>

      {isGasto ? (
        <div className="detalle__personas">
          <h2>Personas</h2>
          <p className="detalle__hint">
            Si pagaste tú y te deben un Bizum, marca “Has pagado” en cada
            persona y luego si ya lo has recibido.
          </p>

          {personas.length === 0 ? (
            <p className="detalle__empty">Aún no hay personas en este gasto.</p>
          ) : (
            <ul className="persona-list">
              {personas.map((p) => (
                <li key={p.id} className="persona-card">
                  <div className="persona-card__top">
                    <strong>{p.nombre}</strong>
                    <button
                      type="button"
                      className="persona-card__remove"
                      aria-label={`Quitar a ${p.nombre}`}
                      onClick={() => removePersona(movimiento.id, p.id)}
                    >
                      Quitar
                    </button>
                  </div>

                  <div className="persona-card__row">
                    <div className="persona-card__field">
                      <span className="persona-card__label">Has pagado</span>
                      <SiNoToggle
                        value={p.hasPagado}
                        ariaLabel={`Has pagado por ${p.nombre}`}
                        yesClassName="is-paid"
                        onChange={(hasPagado) =>
                          updatePersona(movimiento.id, p.id, { hasPagado })
                        }
                      />
                    </div>

                    {p.hasPagado ? (
                      <div className="persona-card__field persona-card__field--bizum">
                        <span className="persona-card__label">
                          Bizum recibido
                        </span>
                        <SiNoToggle
                          value={p.bizumRecibido}
                          ariaLabel={`Bizum recibido de ${p.nombre}`}
                          onChange={(bizumRecibido) =>
                            updatePersona(movimiento.id, p.id, {
                              bizumRecibido,
                            })
                          }
                        />
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form className="persona-add" onSubmit={handleAddPersona}>
            <label className="persona-add__label" htmlFor="persona-nombre">
              Añadir persona
            </label>
            <div className="persona-add__row">
              <input
                id="persona-nombre"
                type="text"
                placeholder="Nombre"
                maxLength={40}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
              <button type="submit" disabled={!nombre.trim()}>
                Añadir
              </button>
            </div>
          </form>
        </div>
      ) : (
        <p className="detalle__hint">
          {isDeuda
            ? 'En una deuda, el deudor o quien te paga queda en Comercio - Deudor.'
            : 'Los ingresos no tienen control de Bizum. Solo los gastos compartidos.'}
        </p>
      )}

      <button
        type="button"
        className="detalle__delete"
        onClick={() => {
          if (confirm('¿Eliminar este movimiento?')) {
            removeMovimiento(movimiento.id)
            navigate('/', { replace: true })
          }
        }}
      >
        Eliminar movimiento
      </button>
    </section>
  )
}
