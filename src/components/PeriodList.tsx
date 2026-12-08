import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { formatMoney } from '../lib/format'
import type { MonthGroup } from '../lib/groupByPeriod'
import './PeriodList.css'

type MoneyItem = {
  id: string
  tipo: 'ingreso' | 'gasto'
  cantidad: number
  fecha: string
}

type Props<T extends MoneyItem> = {
  months: MonthGroup<T>[]
  renderItem: (item: T) => ReactNode
}

function monthSignedTotal<T extends MoneyItem>(items: T[]): number {
  return items.reduce((sum, m) => {
    return sum + (m.tipo === 'gasto' ? -m.cantidad : m.cantidad)
  }, 0)
}

export function PeriodList<T extends MoneyItem>({
  months,
  renderItem,
}: Props<T>) {
  /** Claves de mes colapsadas (YYYY-MM). */
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [activeYear, setActiveYear] = useState<number | null>(null)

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

  const toggleMonth = useCallback((key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const goToYear = useCallback(
    (year: number) => {
      const keys = (monthsByYear.get(year) ?? []).map((month) => month.key)
      setCollapsed((prev) => {
        const yearClosed =
          keys.length > 0 && keys.every((key) => prev.has(key))
        if (activeYear === year && yearClosed) {
          const next = new Set(prev)
          for (const key of keys) next.delete(key)
          return next
        }
        return new Set(months.map((month) => month.key))
      })
      setActiveYear(year)
      window.requestAnimationFrame(() => {
        document
          .getElementById(`period-year-${year}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    },
    [activeYear, months, monthsByYear],
  )

  if (months.length === 0) return null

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
                const monthTotal = monthSignedTotal(month.items)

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
                      <span
                        className={
                          monthTotal >= 0
                            ? 'period-month__total is-pos'
                            : 'period-month__total is-neg'
                        }
                      >
                        {formatMoney(monthTotal)}
                      </span>
                    </button>

                    {!isCollapsed
                      ? month.weeks.map((week) => (
                          <div key={week.key} className="period-week">
                            <h3 className="period-week__header">
                              Semana {week.label}
                            </h3>
                            <div className="mov-list" role="list">
                              {week.items.map((item) => (
                                <div key={item.id} role="listitem">
                                  {renderItem(item)}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))
                      : null}
                  </section>
                )
              })}
            </div>
          )
        })}
      </div>

      {years.length > 0 ? (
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
        </nav>
      ) : null}
    </div>
  )
}
