import { useCallback, useMemo, useState } from 'react'
import { AddMovimientoModal } from '../components/AddMovimientoModal'
import { MovimientoRow } from '../components/MovimientoRow'
import { PeriodList, type VisibleMonth } from '../components/PeriodList'
import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { useMovimientos } from '../context/MovimientosContext'
import { usePreferences } from '../context/PreferencesContext'
import { APP_NAME } from '../lib/appName'
import { groupByMonthAndWeek, sumByTipo } from '../lib/groupByPeriod'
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
  const { formatEur } = usePreferences()
  const [modalOpen, setModalOpen] = useState(false)

  const grouped = useMemo(
    () => groupByMonthAndWeek(movimientos),
    [movimientos],
  )
  const [visible, setVisible] = useState<VisibleMonth | null>(null)
  const onVisibleMonth = useCallback((month: VisibleMonth | null) => {
    setVisible(month)
  }, [])
  const shown = visible ?? (grouped[0]
    ? {
        key: grouped[0].key,
        label: grouped[0].label,
        ...sumByTipo(grouped[0].items),
      }
    : null)
  const totalIngresos = shown?.ingresos ?? 0
  const totalGastos = shown?.gastos ?? 0
  const balance = totalIngresos - totalGastos

  const syncLabel =
    writeStatus === 'writing'
      ? 'Escribiendo en Sheets…'
      : writeStatus === 'error'
        ? `No se escribió en Sheets: ${writeError ?? 'error'}`
        : writeStatus === 'local'
          ? writeError ??
            'Guardado solo en el dispositivo · configura Escritura Sheets en Ajustes'
          : syncStatus === 'loading'
            ? 'Sincronizando Sheets…'
            : syncStatus === 'error'
              ? `Error Sheets: ${syncError ?? 'desconocido'}`
              : lastSyncedAt
                ? `Sheets · ${new Date(lastSyncedAt).toLocaleTimeString('es-ES')}`
                : 'Sheets'

  const syncTone =
    writeStatus === 'error' || writeStatus === 'local' || syncStatus === 'error'
      ? 'error'
      : writeStatus === 'writing' || syncStatus === 'loading'
        ? 'loading'
        : syncStatus

  return (
    <section className="page movimientos">
      <header className="page__header">
        <p className="page__eyebrow">{APP_NAME}</p>
        <h1>Gastos e ingresos</h1>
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
          <strong className="summary__value">{formatEur(totalIngresos)}</strong>
        </div>
        <div className="summary__card summary__card--gasto">
          <span className="summary__label">Gastos</span>
          <strong className="summary__value">{formatEur(totalGastos)}</strong>
        </div>
        <div className="summary__balance">
          <span>Balance{shown ? ` · ${shown.label}` : ''}</span>
          <strong
            className={
              balance >= 0 ? 'summary__balance--pos' : 'summary__balance--neg'
            }
          >
            {formatEur(balance)}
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
        <PeriodList
          months={grouped}
          onVisibleMonth={onVisibleMonth}
          renderItem={(m) => <MovimientoRow movimiento={m} />}
        />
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
        movimientos={movimientos}
        onSave={addMovimiento}
      />
    </section>
  )
}
