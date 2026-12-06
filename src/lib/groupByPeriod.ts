import type { Movimiento } from '../types/movimientos'

export type WeekGroup = {
  key: string
  label: string
  startISO: string
  endISO: string
  items: Movimiento[]
}

export type MonthGroup = {
  key: string // YYYY-MM
  label: string // "Diciembre 2026"
  items: Movimiento[]
  weeks: WeekGroup[]
}

function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Lunes de la semana (ISO / España). */
function startOfWeekMonday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const day = copy.getDay() // 0=domingo
  const diff = day === 0 ? -6 : 1 - day
  copy.setDate(copy.getDate() + diff)
  return copy
}

function endOfWeekSunday(monday: Date): Date {
  const end = new Date(monday)
  end.setDate(end.getDate() + 6)
  return end
}

const monthName = new Intl.DateTimeFormat('es-ES', {
  month: 'long',
  year: 'numeric',
})

const dayMonth = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
})

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function weekLabel(start: Date, end: Date): string {
  return `${dayMonth.format(start)} – ${dayMonth.format(end)}`
}

/**
 * Agrupa movimientos (ya ordenados desc) por mes y, dentro, por semana (lun–dom).
 * Meses y semanas más recientes primero.
 */
export function groupByMonthAndWeek(movimientos: Movimiento[]): MonthGroup[] {
  const byMonth = new Map<string, Movimiento[]>()

  for (const m of movimientos) {
    const key = m.fecha.slice(0, 7) // YYYY-MM
    const list = byMonth.get(key) ?? []
    list.push(m)
    byMonth.set(key, list)
  }

  const monthKeys = [...byMonth.keys()].sort((a, b) => b.localeCompare(a))

  return monthKeys.map((monthKey) => {
    const [y, mo] = monthKey.split('-').map(Number)
    const monthDate = new Date(y, mo - 1, 1)
    const items = byMonth.get(monthKey) ?? []

    const byWeek = new Map<string, Movimiento[]>()
    for (const m of items) {
      const monday = startOfWeekMonday(parseISO(m.fecha))
      const weekKey = toISO(monday)
      const list = byWeek.get(weekKey) ?? []
      list.push(m)
      byWeek.set(weekKey, list)
    }

    const weekKeys = [...byWeek.keys()].sort((a, b) => b.localeCompare(a))
    const weeks: WeekGroup[] = weekKeys.map((weekKey) => {
      const start = parseISO(weekKey)
      const end = endOfWeekSunday(start)
      return {
        key: weekKey,
        label: weekLabel(start, end),
        startISO: weekKey,
        endISO: toISO(end),
        items: byWeek.get(weekKey) ?? [],
      }
    })

    return {
      key: monthKey,
      label: capitalize(monthName.format(monthDate)),
      items,
      weeks,
    }
  })
}
