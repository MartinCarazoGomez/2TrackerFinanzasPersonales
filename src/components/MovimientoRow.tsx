import { Link } from 'react-router-dom'
import { getCategoriaMeta, resolveMovimientoIcon } from '../data/categorias'
import { usePreferences } from '../context/PreferencesContext'
import { formatFecha } from '../lib/format'
import { formatMovimientoLine } from '../lib/movimientoLabel'
import type { Movimiento } from '../types/movimientos'
import './MovimientoRow.css'

type Props = {
  movimiento: Movimiento
}

export function MovimientoRow({ movimiento }: Props) {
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
  const isIngreso = movimiento.tipo === 'ingreso'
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

  return (
    <Link
      to={`/movimiento/${movimiento.id}`}
      className={`mov-row mov-row--${movimiento.tipo}`}
      aria-label={`${line}: ${formatEur(movimiento.cantidad)}`}
    >
      <div className="mov-row__icon" aria-hidden="true">
        <Icon />
      </div>

      <div className="mov-row__body">
        <span className="mov-row__amount">
          {isIngreso ? '+' : '−'}
          {formatEur(movimiento.cantidad)}
        </span>
        <span className="mov-row__detail">{line}</span>
      </div>

      <time className="mov-row__date" dateTime={movimiento.fecha}>
        {formatFecha(movimiento.fecha)}
      </time>
    </Link>
  )
}
