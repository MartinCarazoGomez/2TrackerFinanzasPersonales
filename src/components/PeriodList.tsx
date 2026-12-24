import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { usePreferences } from '../context/PreferencesContext'
import { sumByTipo, type MonthGroup } from '../lib/groupByPeriod'
import './PeriodList.css'

export type VisibleMonth = {
  key: string
  label: string
  ingresos: number
  gastos: number
}

type MoneyItem = {
  id: string
  tipo: 'ingreso' | 'gasto' | 'transferencia' | 'deuda'
  deudaSentido?: 'comprada' | 'recibida'
  cantidad: number
  fecha: string
}

type Props<T extends MoneyItem> = {
  months: MonthGroup<T>[]
  renderItem: (item: T) => ReactNode
  /** Mes abierto más reciente. Si ese mes se cierra, el siguiente abierto. */
  onVisibleMonth?: (month: VisibleMonth | null) => void
}

export function PeriodList<T extends MoneyItem>({
  months,
  renderItem,
  onVisibleMonth,
}: Props<T>) {
  const { formatEur } = usePreferences()
  /** Claves de mes colapsadas (YYYY-MM). */
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  /** Claves de semana colapsadas. */
  const [collapsedWeeks, setCollapsedWeeks] = useState<Set<string>>(
    () => new Set(),
  )
  const [activeYear, setActiveYear] = useState<number | null>(null)
  /** Evita que el scroll del salto de año cambie el año activo a mitad de camino. */
  const yearLockRef = useRef<number | null>(null)

  const years = useMemo(() => {
    const set = new Set<number>()
    for (const m of months) {
      const y = Number(m.key.slice(0, 4))
      if (Number.isFinite(y)) set.add(y)
    }
    return [...set].sort((a, b) => b - a)
  }, [months])

  const monthsByYear = useMemo(() => {
    const map = new Map<number, MonthGroup<T>[]>()
    for (const month of months) {
      const y = Number(month.key.slice(0, 4))
      const list = map.get(y) ?? []
      list.push(month)
      map.set(y, list)
    }
    return map
  }, [months])

  const visibleMonth = useMemo((): VisibleMonth | null => {
    const month = months.find((item) => !collapsed.has(item.key)) ?? months[0]
    if (!month) return null
    return { key: month.key, label: month.label, ...sumByTipo(month.items) }
  }, [months, collapsed])

  useEffect(() => {
    onVisibleMonth?.(visibleMonth)
  }, [onVisibleMonth, visibleMonth])

  // Marca el año visible al hacer scroll (útil en iPhone con rail fijo).
  useEffect(() => {
    if (years.length === 0) return
    const nodes = years
      .map((year) => document.getElementById(`period-year-${year}`))
      .filter((n): n is HTMLElement => Boolean(n))
    if (nodes.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (yearLockRef.current != null) return
        if (!visible?.target.id.startsWith('period-year-')) return
        const y = Number(visible.target.id.replace('period-year-', ''))
        if (Number.isFinite(y)) setActiveYear(y)
      },
      { root: null, rootMargin: '-20% 0px -55% 0px', threshold: [0.05, 0.25, 0.5] },
    )
    for (const node of nodes) observer.observe(node)
    return () => observer.disconnect()
  }, [years, months.length])

  const toggleMonth = useCallback((key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const toggleWeek = useCallback((key: string) => {
    setCollapsedWeeks((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const goToYear = useCallback(
    (year: number) => {
      const keys = (monthsByYear.get(year) ?? []).map((month) => month.key)
      const currentYear = activeYear ?? years[0] ?? null
      setCollapsed((prev) => {
        const next = new Set(prev)
        const yearOpen = keys.some((key) => !prev.has(key))
        if (currentYear === year && yearOpen) {
          for (const key of keys) next.add(key)
          return next
        }
        for (const key of keys) next.delete(key)
        return next
      })
      setActiveYear(year)
      yearLockRef.current = year
      window.requestAnimationFrame(() => {
        document
          .getElementById(`period-year-${year}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      window.setTimeout(() => {
        if (yearLockRef.current === year) yearLockRef.current = null
      }, 900)
    },
    [activeYear, monthsByYear, years],
  )

  if (months.length === 0) return null

  const rail =
    years.length > 0
      ? createPortal(
          <nav className="year-rail" aria-label="Ir a año">
            {years.map((year) => (
              <button
                key={year}
                type="button"
                className={`year-rail__btn${activeYear === year ? ' is-active' : ''}`}
                aria-expanded={
                  !(monthsByYear.get(year) ?? []).every((month) =>
                    collapsed.has(month.key),
                  )
                }
                onClick={() => goToYear(year)}
              >
                {year}
              </button>
            ))}
          </nav>,
          document.body,
        )
      : null

  return (
    <div className="period-shell">
      <div className="period-list">
        {years.map((year) => {
          const yearMonths = monthsByYear.get(year) ?? []
          return (
            <div
              key={year}
              id={`period-year-${year}`}
              className="period-year"
            >
              <div className="period-year__label" aria-hidden="true">
                {year}
              </div>
              {yearMonths.map((month) => {
                const isCollapsed = collapsed.has(month.key)
                const flows = sumByTipo(month.items)

                return (
                  <section
                    key={month.key}
                    className={`period-month${isCollapsed ? ' is-collapsed' : ''}`}
                  >
                    <button
                      type="button"
                      className="period-month__header"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleMonth(month.key)}
                    >
                      <span className="period-month__title">
                        <span className="period-month__chevron" aria-hidden="true">
                          {isCollapsed ? '▸' : '▾'}
                        </span>
                        <h2>{month.label}</h2>
                      </span>
                      <span className="period-month__flows">
                        <span className="period-month__flow is-pos">
                          {formatEur(flows.ingresos)}
                        </span>
                        <span className="period-month__flow is-neg">
                          {formatEur(flows.gastos)}
                        </span>
                      </span>
                    </button>

                    {!isCollapsed
                      ? month.weeks.map((week) => {
                          const weekCollapsed = collapsedWeeks.has(week.key)
                          const weekFlows = sumByTipo(week.items)
                          return (
                            <div
                              key={week.key}
                              className={`period-week${weekCollapsed ? ' is-collapsed' : ''}`}
                            >
                              <button
                                type="button"
                                className="period-week__header"
                                aria-expanded={!weekCollapsed}
                                onClick={() => toggleWeek(week.key)}
                              >
                                <span className="period-week__title">
                                  <span
                                    className="period-week__chevron"
                                    aria-hidden="true"
                                  >
                                    {weekCollapsed ? '▸' : '▾'}
                                  </span>
                                  Semana {week.label}
                                </span>
                                <span className="period-week__flows">
                                  <span className="period-week__flow is-pos">
                                    {formatEur(weekFlows.ingresos)}
                                  </span>
                                  <span className="period-week__flow is-neg">
                                    {formatEur(weekFlows.gastos)}
                                  </span>
                                </span>
                              </button>
                              {!weekCollapsed ? (
                                <div className="mov-list" role="list">
                                  {week.items.map((item) => (
                                    <div key={item.id} role="listitem">
                                      {renderItem(item)}
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          )
                        })
                      : null}
                  </section>
                )
              })}
            </div>
          )
        })}
      </div>

      {rail}
    </div>
  )
}
