import { Link } from 'react-router-dom'
import { getCategoriaMeta } from '../data/categorias'
import { formatFecha, formatMoney } from '../lib/format'
import { movimientoDetailLines } from '../lib/movimientoLabel'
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
  const lines = movimientoDetailLines(movimiento)
  const shown = lines.length > 0 ? lines : [meta.label]
  const bizum =
    pendientes > 0
      ? `${pendientes} Bizum pendiente${pendientes === 1 ? '' : 's'}`
      : ''

  return (
    <Link
      to={`/movimiento/${movimiento.id}`}
      className={`mov-row mov-row--${movimiento.tipo}`}
      aria-label={`${shown.join(', ')}: ${formatMoney(movimiento.cantidad)}`}
    >
      <div className="mov-row__icon" aria-hidden="true">
        <Icon />
      </div>

      <div className="mov-row__body">
        <span className="mov-row__amount">
          {isIngreso ? '+' : '−'}
          {formatMoney(movimiento.cantidad)}
        </span>
        <span className="mov-row__details">
          {shown.map((line, index) => (
            <span key={`${index}-${line}`} className="mov-row__detail">
              {line}
            </span>
          ))}
          {bizum ? <span className="mov-row__detail">{bizum}</span> : null}
        </span>
      </div>

      <time className="mov-row__date" dateTime={movimiento.fecha}>
        {formatFecha(movimiento.fecha)}
      </time>
    </Link>
  )
}
