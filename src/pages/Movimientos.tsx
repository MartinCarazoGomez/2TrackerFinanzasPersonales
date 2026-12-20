import { useCallback, useMemo, useState } from 'react'
import { AddMovimientoModal } from '../components/AddMovimientoModal'
import { MovimientoFilterBar } from '../components/MovimientoFilterBar'
import { MovimientoRow } from '../components/MovimientoRow'
import { PeriodList, type VisibleMonth } from '../components/PeriodList'
import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { useMovimientos } from '../context/MovimientosContext'
import { usePreferences } from '../context/PreferencesContext'
import { useMovimientoVistaFilter } from '../hooks/useMovimientoVistaFilter'
import { APP_NAME } from '../lib/appName'
import { groupByMonthAndWeek, sumByTipo } from '../lib/groupByPeriod'
import { etiquetaVistaFiltro } from '../lib/movimientoVistaFilter'
import './Movimientos.css'

export function Movimientos() {
  const {
    movimientos,
    addMovimiento,
    pushMovimientosToSheets,
    syncStatus,
    syncError,
    lastSyncedAt,
    writeStatus,
    writeError,
    refreshFromSheets,
  } = useMovimientos()
  const { formatEur } = usePreferences()
  const [modalOpen, setModalOpen] = useState(false)
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [pushMsg, setPushMsg] = useState<string | null>(null)

  const localIds = useMemo(
    () =>
      movimientos.filter((m) => m.source === 'local').map((m) => m.id),
    [movimientos],
  )

  const {
    filtro,
    filtered,
    ques,
    activo: filtroActivo,
    setTipo,
    setQue,
    reset: resetFiltro,
  } = useMovimientoVistaFilter(movimientos)

  const grouped = useMemo(
    () => groupByMonthAndWeek(filtered),
    [filtered],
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

  function enterSelectMode() {
    setSelectMode(true)
    setSelectedIds(new Set(localIds))
    setPushMsg(
      localIds.length > 0
        ? `${localIds.length} local${localIds.length === 1 ? '' : 'es'} preseleccionado${localIds.length === 1 ? '' : 's'}. También puedes marcar otros.`
        : 'Elige los movimientos a enviar a Sheets.',
    )
  }

  function exitSelectMode() {
    setSelectMode(false)
    setSelectedIds(new Set())
    setPushMsg(null)
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handlePushSelected() {
    const ids = [...selectedIds]
    if (ids.length === 0) {
      setPushMsg('Selecciona al menos un movimiento.')
      return
    }
    setPushMsg(`Enviando ${ids.length}…`)
    const result = await pushMovimientosToSheets(ids)
    if (result.ok > 0 && result.failed === 0) {
      setPushMsg(
        `Enviados ${result.ok} a Sheets.`,
      )
      exitSelectMode()
      return
    }
    if (result.ok > 0) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        // Los OK ya se quitaron del estado; limpiamos selección huérfana.
        for (const id of ids) {
          if (!movimientos.some((m) => m.id === id && next.has(id))) {
            next.delete(id)
          }
        }
        return next
      })
      setPushMsg(
        `Enviados ${result.ok}. Fallaron ${result.failed}${result.error ? `: ${result.error}` : '.'}`,
      )
      return
    }
    setPushMsg(result.error || 'No se pudo enviar nada a Sheets.')
  }

  return (
    <section className="page movimientos">
      <header className="page__header">
        <div className="page__title-row">
          <p className="page__eyebrow">{APP_NAME}</p>
          {movimientos.length > 0 ? (
            <MovimientoFilterBar
              filtro={filtro}
              ques={ques}
              activo={filtroActivo}
              onTipo={setTipo}
              onQue={setQue}
              onReset={resetFiltro}
            />
          ) : null}
        </div>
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
              disabled={syncStatus === 'loading' || selectMode}
            >
              Actualizar
            </button>
            <button
              type="button"
              className={`movimientos__sync-btn${selectMode ? ' is-active' : ''}`}
              onClick={() => (selectMode ? exitSelectMode() : enterSelectMode())}
              disabled={writeStatus === 'writing' || movimientos.length === 0}
            >
              {selectMode ? 'Cancelar envío' : 'Enviar a Sheets'}
            </button>
          </div>
        </div>
      </header>

      {selectMode ? (
        <div className="movimientos__push" aria-live="polite">
          <p className="movimientos__push-help">
            Marca los que quieras subir al Excel. Los marcados como{' '}
            <strong>Local</strong> son los que aún no están en Sheets.
            {localIds.length > 0
              ? ` Hay ${localIds.length} local${localIds.length === 1 ? '' : 'es'}.`
              : ''}
          </p>
          <div className="movimientos__push-actions">
            <button
              type="button"
              className="movimientos__sync-btn"
              disabled={localIds.length === 0 || writeStatus === 'writing'}
              onClick={() => setSelectedIds(new Set(localIds))}
            >
              Solo locales
            </button>
            <button
              type="button"
              className="movimientos__sync-btn"
              disabled={writeStatus === 'writing'}
              onClick={() => setSelectedIds(new Set())}
            >
              Limpiar
            </button>
            <button
              type="button"
              className="movimientos__sync-btn movimientos__sync-btn--primary"
              disabled={selectedIds.size === 0 || writeStatus === 'writing'}
              onClick={() => void handlePushSelected()}
            >
              {writeStatus === 'writing'
                ? 'Enviando…'
                : `Enviar ${selectedIds.size || ''}`}
            </button>
          </div>
          {pushMsg ? <p className="movimientos__push-msg">{pushMsg}</p> : null}
        </div>
      ) : null}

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
          <span className="summary__label">Balance</span>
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
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ±
          </div>
          <h2>Nada con este filtro</h2>
          <p>
            No hay movimientos que coincidan
            {etiquetaVistaFiltro(filtro)
              ? ` (${etiquetaVistaFiltro(filtro)})`
              : ''}
            . Abre los filtros para cambiarlo o quitarlo.
          </p>
        </div>
      ) : (
        <PeriodList
          months={grouped}
          onVisibleMonth={onVisibleMonth}
          renderItem={(m) => (
            <MovimientoRow
              movimiento={m}
              selectMode={selectMode}
              selected={selectedIds.has(m.id)}
              onToggleSelect={toggleSelect}
            />
          )}
        />
      )}

      {!selectMode ? (
        <button
          type="button"
          className="fab"
          aria-label="Añadir movimiento"
          onClick={() => setModalOpen(true)}
        >
          <span aria-hidden="true">+</span>
        </button>
      ) : null}

      <AddMovimientoModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        movimientos={movimientos}
        onSave={addMovimiento}
      />
    </section>
  )
}
