import { Link } from 'react-router-dom'
import { getCategoriaMeta, resolveMovimientoIcon } from '../data/categorias'
import { usePreferences } from '../context/PreferencesContext'
import { formatFecha } from '../lib/format'
import { formatMovimientoLine } from '../lib/movimientoLabel'
import {
  clasificarTipoMovimiento,
  efectoCajaMovimiento,
  type Movimiento,
} from '../types/movimientos'
import './MovimientoRow.css'

type Props = {
  movimiento: Movimiento
  selectMode?: boolean
  selected?: boolean
  onToggleSelect?: (id: string) => void
}

export function MovimientoRow({
  movimiento,
  selectMode = false,
  selected = false,
  onToggleSelect,
}: Props) {
  const { formatEur } = usePreferences()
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
  const isDeuda = clasificarTipoMovimiento(movimiento) === 'deuda'
  const isTransfer = kind === 'transferencia'
  const isIngreso = kind === 'ingreso'
  const isLocal = movimiento.source === 'local'
  const personas = movimiento.personas ?? []
  const pendientes = personas.filter(
    (p) => p.hasPagado && !p.bizumRecibido,
  ).length
  const bizum =
    pendientes > 0
      ? `${pendientes} Bizum pendiente${pendientes === 1 ? '' : 's'}`
      : ''
  const line =
    [
      formatMovimientoLine({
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
      }),
      bizum,
    ]
      .filter(Boolean)
      .join(' · ') || meta.label

  const amountLabel = isTransfer
    ? formatEur(movimiento.cantidad)
    : `${isIngreso ? '+' : '−'}${formatEur(movimiento.cantidad)}`

  const body = (
    <>
      {selectMode ? (
        <span
          className={`mov-row__check${selected ? ' is-on' : ''}`}
          aria-hidden="true"
        >
          {selected ? '✓' : ''}
        </span>
      ) : (
        <div className="mov-row__icon" aria-hidden="true">
          <Icon />
        </div>
      )}

      <div className="mov-row__body">
        <span className="mov-row__amount">
          {amountLabel}
          {isLocal ? <span className="mov-row__local">Local</span> : null}
        </span>
        <span className="mov-row__detail">{line}</span>
      </div>

      <time className="mov-row__date" dateTime={movimiento.fecha}>
        {formatFecha(movimiento.fecha)}
      </time>
    </>
  )

  if (selectMode) {
    return (
      <button
        type="button"
        className={`mov-row mov-row--${kind}${isDeuda ? ' mov-row--deuda' : ''}${selected ? ' is-selected' : ''}`}
        aria-pressed={selected}
        aria-label={`${selected ? 'Quitar' : 'Seleccionar'} ${line}: ${amountLabel}`}
        onClick={() => onToggleSelect?.(movimiento.id)}
      >
        {body}
      </button>
    )
  }

  return (
    <Link
      to={`/movimiento/${movimiento.id}`}
      className={`mov-row mov-row--${kind}${isDeuda ? ' mov-row--deuda' : ''}`}
      aria-label={`${line}: ${amountLabel}`}
    >
      {body}
    </Link>
  )
}
