import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MovimientoFilterBar } from '../components/MovimientoFilterBar'
import { PeriodList, type VisibleMonth } from '../components/PeriodList'
import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { useMovimientos } from '../context/MovimientosContext'
import { usePreferences } from '../context/PreferencesContext'
import { getCategoriaMeta, resolveMovimientoIcon } from '../data/categorias'
import { useMovimientoVistaFilter } from '../hooks/useMovimientoVistaFilter'
import { APP_NAME } from '../lib/appName'
import { formatFecha } from '../lib/format'
import { groupByMonthAndWeek, sumByTipo } from '../lib/groupByPeriod'
import { formatMovimientoLine } from '../lib/movimientoLabel'
import { etiquetaVistaFiltro } from '../lib/movimientoVistaFilter'
import {
  clasificarTipoMovimiento,
  efectoCajaMovimiento,
  type Devengo,
} from '../types/movimientos'
import './Movimientos.css'
import './Devengados.css'

export function Devengados() {
  const { devengos, syncStatus, lastSyncedAt, refreshFromSheets } =
    useMovimientos()
  const { formatEur } = usePreferences()

  const {
    filtro,
    filtered,
    ques,
    activo: filtroActivo,
    setTipo,
    setQue,
    reset: resetFiltro,
  } = useMovimientoVistaFilter(devengos)

  const spreadCount = useMemo(
    () => filtered.filter((item) => item.fromSpread).length,
    [filtered],
  )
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
    syncStatus === 'loading'
      ? 'Sincronizando…'
      : lastSyncedAt
        ? `Sheets · ${new Date(lastSyncedAt).toLocaleTimeString('es-ES')}`
        : 'Sheets'

  return (
    <section className="page">
      <header className="page__header">
        <div className="page__title-row">
          <p className="page__eyebrow">{APP_NAME}</p>
          {devengos.length > 0 ? (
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
        <h1>Devengados</h1>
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
          <span className="summary__label">Ingresos</span>
          <strong className="summary__value">
            {formatEur(totalIngresos)}
          </strong>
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

      {devengos.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ▢
          </div>
          <h2>Sin devengos aún</h2>
          <p>Cuando haya movimientos en Sheets, aparecerán aquí asignados.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            ▢
          </div>
          <h2>Nada con este filtro</h2>
          <p>
            No hay devengos que coincidan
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
          renderItem={(d) => <DevengoRow d={d} />}
        />
      )}
    </section>
  )
}

function DevengoRow({ d }: { d: Devengo }) {
  const { formatEur } = usePreferences()
  const meta = getCategoriaMeta(d.tipo, d.categoria)
  const Icon = resolveMovimientoIcon({
    tipo: d.tipo,
    categoria: d.categoria,
    merchant: d.merchant,
    description: d.description,
    subcategory: d.subcategory,
    detail: d.detail,
    categoryGroup: d.categoryGroup,
  })
  const line =
    formatMovimientoLine({
      merchant: d.merchant,
      description: d.description,
      paymentMethod: d.paymentMethod,
      categoryGroup: d.categoryGroup,
      subcategory: d.subcategory,
      detail: d.detail,
      transferFrom: d.transferFrom,
      transferTo: d.transferTo,
      fechaPago: d.fechaPago,
      fechaDevengo: d.fechaDevengo,
      spreadOverTime: d.spreadOverTime,
    }) || meta.label

  const kind = efectoCajaMovimiento(d)
  const isDeuda = clasificarTipoMovimiento(d) === 'deuda'
  return (
    <Link
      to={`/movimiento/${d.parentId}`}
      className={`mov-row mov-row--${kind}${isDeuda ? ' mov-row--deuda' : ''}`}
      role="listitem"
    >
      <div className="mov-row__icon" aria-hidden="true">
        <Icon />
      </div>
      <div className="mov-row__body">
        <span className="mov-row__amount">
          {kind === 'transferencia'
            ? formatEur(d.cantidad)
            : `${kind === 'ingreso' ? '+' : '−'}${formatEur(d.cantidad)}`}
        </span>
        <span className="mov-row__detail">{line}</span>
      </div>
      <time className="mov-row__date" dateTime={d.fecha}>
        {formatFecha(d.fecha)}
      </time>
    </Link>
  )
}
