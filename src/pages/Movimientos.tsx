import { useMemo, useState } from 'react'
import { AddMovimientoModal } from '../components/AddMovimientoModal'
import { MovimientoRow } from '../components/MovimientoRow'
import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { useMovimientos } from '../context/MovimientosContext'
import { APP_NAME } from '../lib/appName'
import { formatMoney } from '../lib/format'
import { groupByMonthAndWeek } from '../lib/groupByPeriod'
import './Movimientos.css'

export function Movimientos() {
  const {
    movimientos,
    addMovimiento,
    syncStatus,
    syncError,
    lastSyncedAt,
    writeStatus,
    writeError,
    refreshFromSheets,
  } = useMovimientos()
  const [modalOpen, setModalOpen] = useState(false)

  const { totalIngresos, totalGastos } = useMemo(() => {
    let ingresos = 0
    let gastos = 0
    for (const m of movimientos) {
      if (m.tipo === 'ingreso') ingresos += m.cantidad
      else gastos += m.cantidad
    }
    return { totalIngresos: ingresos, totalGastos: gastos }
  }, [movimientos])

  const grouped = useMemo(
    () => groupByMonthAndWeek(movimientos),
    [movimientos],
  )

  const balance = totalIngresos - totalGastos

  const syncLabel =
    writeStatus === 'writing'
      ? 'Escribiendo en Sheets…'
      : writeStatus === 'error'
        ? `No se escribió en Sheets: ${writeError ?? 'error'}`
        : syncStatus === 'loading'
          ? 'Sincronizando Sheets…'
          : syncStatus === 'error'
            ? `Error Sheets: ${syncError ?? 'desconocido'}`
            : lastSyncedAt
              ? `Sheets · ${new Date(lastSyncedAt).toLocaleTimeString('es-ES')}`
              : 'Sheets'

  const syncTone =
    writeStatus === 'error' || syncStatus === 'error'
      ? 'error'
      : writeStatus === 'writing' || syncStatus === 'loading'
        ? 'loading'
        : syncStatus

  return (
    <section className="page movimientos">
      <header className="page__header">
        <p className="page__eyebrow">{APP_NAME}</p>
        <h1>Gastos e ingresos</h1>
        <p className="page__lead">
          Caja: lo que pagaste el día del cobro (Date Paid), sin prorratear.
        </p>
        <div className="movimientos__sync">
          <span
            className={`movimientos__sync-status is-${syncTone}`}
            aria-live="polite"
          >
            {syncLabel}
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
          <span className="summary__label">Ingresos</span>
          <strong className="summary__value">{formatMoney(totalIngresos)}</strong>
        </div>
        <div className="summary__card summary__card--gasto">
          <span className="summary__label">Gastos</span>
          <strong className="summary__value">{formatMoney(totalGastos)}</strong>
        </div>
        <div className="summary__balance">
          <span>Balance</span>
          <strong
            className={
              balance >= 0 ? 'summary__balance--pos' : 'summary__balance--neg'
            }
          >
            {formatMoney(balance)}
          </strong>
        </div>
      </div>

      {movimientos.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ±
          </div>
          <h2>Sin movimientos aún</h2>
          <p>
            Se cargan desde Google Sheets al abrir la app. También puedes
            pulsar + para un apunte local.
          </p>
        </div>
      ) : (
        <div className="period-list">
          {grouped.map((month) => {
            const monthTotal = month.items.reduce((sum, m) => {
              return sum + (m.tipo === 'gasto' ? -m.cantidad : m.cantidad)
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
                      {week.items.map((m) => (
                        <div key={m.id} role="listitem">
                          <MovimientoRow movimiento={m} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            )
          })}
        </div>
      )}

      <button
        type="button"
        className="fab"
        aria-label="Añadir movimiento"
        onClick={() => setModalOpen(true)}
      >
        <span aria-hidden="true">+</span>
      </button>

      <AddMovimientoModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={addMovimiento}
      />
    </section>
  )
}
