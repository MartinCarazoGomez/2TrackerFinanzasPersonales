import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { useMovimientos } from '../context/MovimientosContext'
import { getCategoriaMeta } from '../data/categorias'
import { APP_NAME } from '../lib/appName'
import { formatFecha, formatMoney } from '../lib/format'
import { groupByMonthAndWeek } from '../lib/groupByPeriod'
import type { Devengo } from '../types/movimientos'
import './Movimientos.css'
import './Devengados.css'

export function Devengados() {
  const { devengos, syncStatus, lastSyncedAt, refreshFromSheets } =
    useMovimientos()

  const { totalGastos, totalIngresos, spreadCount } = useMemo(() => {
    let gastos = 0
    let ingresos = 0
    let spread = 0
    for (const d of devengos) {
      if (d.tipo === 'ingreso') ingresos += d.cantidad
      else gastos += d.cantidad
      if (d.fromSpread) spread += 1
    }
    return { totalGastos: gastos, totalIngresos: ingresos, spreadCount: spread }
  }, [devengos])

  const grouped = useMemo(() => groupByMonthAndWeek(devengos), [devengos])

  const balance = totalIngresos - totalGastos

  const syncLabel =
    syncStatus === 'loading'
      ? 'Sincronizando…'
      : lastSyncedAt
        ? `Sheets · ${new Date(lastSyncedAt).toLocaleTimeString('es-ES')}`
        : 'Sheets'

  return (
    <section className="page">
      <header className="page__header">
        <p className="page__eyebrow">{APP_NAME}</p>
        <h1>Devengados</h1>
        <p className="page__lead">
          Gasto asignado por día. Lo prorrateado (p. ej. gasolina entre fechas)
          se reparte según la regla de días de la hoja.
        </p>
        <div className="movimientos__sync">
          <span className={`movimientos__sync-status is-${syncStatus}`}>
            {syncLabel}
            {spreadCount > 0 ? ` · ${spreadCount} líneas prorrateadas` : ''}
          </span>
          <div className="movimientos__sync-actions">
            <a
              className="movimientos__sync-btn"
              href={SHEETS_CONFIG.spreadsheetUrl}
              target="_blank"
              rel="noreferrer"
            >
              Abrir Sheets
            </a>
            <button
              type="button"
              className="movimientos__sync-btn"
              onClick={() => void refreshFromSheets()}
              disabled={syncStatus === 'loading'}
            >
              Actualizar
            </button>
          </div>
        </div>
      </header>

      <div className="summary">
        <div className="summary__card summary__card--ingreso">
          <span className="summary__label">Ingresos asig.</span>
          <strong className="summary__value">
            {formatMoney(totalIngresos)}
          </strong>
        </div>
        <div className="summary__card summary__card--gasto">
          <span className="summary__label">Gastos asig.</span>
          <strong className="summary__value">{formatMoney(totalGastos)}</strong>
        </div>
        <div className="summary__balance">
          <span>Balance devengado</span>
          <strong
            className={
              balance >= 0 ? 'summary__balance--pos' : 'summary__balance--neg'
            }
          >
            {formatMoney(balance)}
          </strong>
        </div>
      </div>

      {devengos.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ▢
          </div>
          <h2>Sin devengos aún</h2>
          <p>Cuando haya movimientos en Sheets, aparecerán aquí asignados.</p>
        </div>
      ) : (
        <div className="period-list">
          {grouped.map((month) => {
            const monthTotal = month.items.reduce((sum, d) => {
              return sum + (d.tipo === 'gasto' ? -d.cantidad : d.cantidad)
            }, 0)

            return (
              <section key={month.key} className="period-month">
                <header className="period-month__header">
                  <h2>{month.label}</h2>
                  <span
                    className={
                      monthTotal >= 0
                        ? 'period-month__total is-pos'
                        : 'period-month__total is-neg'
                    }
                  >
                    {formatMoney(monthTotal)}
                  </span>
                </header>

                {month.weeks.map((week) => (
                  <div key={week.key} className="period-week">
                    <h3 className="period-week__header">
                      Semana {week.label}
                    </h3>
                    <div className="mov-list" role="list">
                      {week.items.map((d) => (
                        <DevengoRow key={d.id} d={d} />
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}

function DevengoRow({ d }: { d: Devengo }) {
  const meta = getCategoriaMeta(d.tipo, d.categoria)
  const Icon = meta.icon
  const title = d.merchant || meta.label
  const detail = [d.subcategory, d.categoryGroup].filter(Boolean).join(' · ')

  return (
    <Link
      to={`/movimiento/${d.parentId}`}
      className={`mov-row mov-row--${d.tipo}`}
      role="listitem"
    >
      <div className="mov-row__icon" aria-hidden="true">
        <Icon />
      </div>
      <div className="mov-row__body">
        <span className="mov-row__amount">
          {d.tipo === 'ingreso' ? '+' : '−'}
          {formatMoney(d.cantidad)}
        </span>
        <span className="mov-row__category">
          {title}
          {detail ? ` · ${detail}` : ` · ${meta.label}`}
          {d.fromSpread ? (
            <span className="devengo-badge"> prorrateado</span>
          ) : null}
        </span>
      </div>
      <time className="mov-row__date" dateTime={d.fecha}>
        {formatFecha(d.fecha)}
      </time>
    </Link>
  )
}
