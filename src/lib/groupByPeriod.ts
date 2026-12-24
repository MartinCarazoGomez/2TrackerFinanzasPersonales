import {
  efectoCajaMovimiento,
  type DeudaSentido,
  type MovimientoTipo,
} from '../types/movimientos'

type WithFecha = { fecha: string }

export type WeekGroup<T extends WithFecha = WithFecha> = {
  key: string
  label: string
  startISO: string
  endISO: string
  items: T[]
}

export type MonthGroup<T extends WithFecha = WithFecha> = {
  key: string // YYYY-MM
  label: string // "Diciembre 2026"
  items: T[]
  weeks: WeekGroup<T>[]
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

function startOfWeek(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const day = copy.getDay()
  const diff = day === 0 ? -6 : 1 - day
  copy.setDate(copy.getDate() + diff)
  return copy
}

function endOfWeek(start: Date): Date {
  const end = new Date(start)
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
 * Agrupa ítems con fecha ISO (ya ordenados desc) por mes y, dentro, por semana.
 * Meses y semanas más recientes primero.
 */
export function groupByMonthAndWeek<T extends WithFecha>(items: T[]): MonthGroup<T>[] {
  const byMonth = new Map<string, T[]>()

  for (const item of items) {
    const key = item.fecha.slice(0, 7) // YYYY-MM
    const list = byMonth.get(key) ?? []
    list.push(item)
    byMonth.set(key, list)
  }

  const monthKeys = [...byMonth.keys()].sort((a, b) => b.localeCompare(a))

  return monthKeys.map((monthKey) => {
    const [y, mo] = monthKey.split('-').map(Number)
    const monthDate = new Date(y, mo - 1, 1)
    const monthItems = byMonth.get(monthKey) ?? []

    const byWeek = new Map<string, T[]>()
    for (const item of monthItems) {
      const weekStart = startOfWeek(parseISO(item.fecha))
      const weekKey = toISO(weekStart)
      const list = byWeek.get(weekKey) ?? []
      list.push(item)
      byWeek.set(weekKey, list)
    }

    const weekKeys = [...byWeek.keys()].sort((a, b) => b.localeCompare(a))
    const weeks: WeekGroup<T>[] = weekKeys.map((weekKey) => {
      const start = parseISO(weekKey)
      const end = endOfWeek(start)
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
      items: monthItems,
      weeks,
    }
  })
}

export function sumByTipo<
  T extends {
    tipo: MovimientoTipo
    deudaSentido?: DeudaSentido
    cantidad: number
    transferFrom?: string
    transferTo?: string
    subcategory?: string
    detail?: string
    description?: string
    categoryGroup?: string
  },
>(items: T[]): { ingresos: number; gastos: number } {
  let ingresos = 0
  let gastos = 0
  for (const item of items) {
    const kind = efectoCajaMovimiento(item)
    if (kind === 'transferencia') continue
    if (kind === 'ingreso') ingresos += item.cantidad
    else if (kind === 'gasto') gastos += item.cantidad
  }
  return { ingresos, gastos }
}
