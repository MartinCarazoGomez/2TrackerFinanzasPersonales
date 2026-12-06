import { Link } from 'react-router-dom'
import { getCategoriaMeta } from '../data/categorias'
import { formatFecha, formatMoney } from '../lib/format'
import type { Movimiento } from '../types/movimientos'
import './MovimientoRow.css'

type Props = {
  movimiento: Movimiento
}

export function MovimientoRow({ movimiento }: Props) {
  const meta = getCategoriaMeta(movimiento.tipo, movimiento.categoria)
  const Icon = meta.icon
  const isIngreso = movimiento.tipo === 'ingreso'
  const personas = movimiento.personas ?? []
  const pendientes = personas.filter(
    (p) => p.hasPagado && !p.bizumRecibido,
  ).length
  const title = movimiento.merchant || meta.label
  const detail = [movimiento.subcategory, movimiento.categoryGroup]
    .filter(Boolean)
    .join(' · ')

  return (
    <Link
      to={`/movimiento/${movimiento.id}`}
      className={`mov-row mov-row--${movimiento.tipo}`}
      aria-label={`${title}: ${formatMoney(movimiento.cantidad)}`}
    >
      <div className="mov-row__icon" aria-hidden="true">
        <Icon />
      </div>

      <div className="mov-row__body">
        <span className="mov-row__amount">
          {isIngreso ? '+' : '−'}
          {formatMoney(movimiento.cantidad)}
        </span>
        <span className="mov-row__category">
          {title}
          {detail ? ` · ${detail}` : ` · ${meta.label}`}
          {pendientes > 0
            ? ` · ${pendientes} Bizum pendiente${pendientes === 1 ? '' : 's'}`
            : ''}
        </span>
      </div>

      <time className="mov-row__date" dateTime={movimiento.fecha}>
        {formatFecha(movimiento.fecha)}
      </time>
    </Link>
  )
}
