import { efectoCajaMovimiento } from '../types/movimientos'
import { convertAmount } from './fx'

/**
 * Series de la pestaña Patrimonio.
 * - Gastos e ingresos: suma por tramo, según la fecha de pago/cobro.
 * - Patrimonio: si hay hoja de patrimonio, el valor reconstruido de esa hoja.
 *   Si no, saldo acumulado (ingresos − gastos) + cartera local.
 */

export const RANGE_PRESETS = [
  { id: '1w', label: '1 semana' },
  { id: '1m', label: '1 mes' },
  { id: '3m', label: '3 meses' },
  { id: '6m', label: '6 meses' },
  { id: '12m', label: '12 meses' },
  { id: '3y', label: '3 años' },
  { id: '5y', label: '5 años' },
  { id: 'all', label: 'Todo' },
] as const

export type RangePresetId = (typeof RANGE_PRESETS)[number]['id']

export type SeriesPoint = {
  date: string
  label: string
  detail: string
  value: number
}

export type Step = { date: string; value: number }

export type PatrimonioModel = {
  earliest: string | null
  gastos: { fecha: string; amount: number }[]
  ingresos: { fecha: string; amount: number }[]
  cashSteps: Step[]
  portfolioSteps: Step[]
  /** La serie de cartera ya es un nivel (no un incremento) y viene de la hoja. */
  portfolioFromSheet: boolean
}

type FlowMovement = {
  fecha: string
  tipo: 'ingreso' | 'gasto' | 'transferencia' | 'deuda'
  deudaSentido?: 'comprada' | 'recibida'
  categoryGroup?: string
  /** Importe en euros. */
  cantidad: number
}

type Granularity = 'day' | 'week' | 'month' | 'year'

const dayMonthFmt = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
})
const monthYearFmt = new Intl.DateTimeFormat('es-ES', {
  month: 'short',
  year: '2-digit',
})
const longFmt = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const monthLongFmt = new Intl.DateTimeFormat('es-ES', {
  month: 'long',
  year: 'numeric',
})

export function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function toLocalISODate(value: string): string {
  if (isISODate(value)) return value
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return toISODate(d)
}

export function presetTitle(id: RangePresetId): string {
  switch (id) {
    case '1w':
      return 'Última semana'
    case '1m':
      return 'Último mes'
    case '3m':
      return 'Últimos 3 meses'
    case '6m':
      return 'Últimos 6 meses'
    case '12m':
      return 'Últimos 12 meses'
    case '3y':
      return 'Últimos 3 años'
    case '5y':
      return 'Últimos 5 años'
    case 'all':
      return 'Todo el historial'
  }
}

export function presetBounds(
  id: RangePresetId,
  today: string,
  earliest: string | null,
): { from: string; to: string } {
  const endISO = isISODate(today) ? today : toISODate(new Date())
  if (id === 'all') {
    const from =
      earliest && isISODate(earliest) && earliest <= endISO ? earliest : endISO
    return { from, to: endISO }
  }

  const end = parseISODate(endISO)
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate())
  switch (id) {
    case '1w':
      start.setDate(start.getDate() - 6)
      break
    case '1m':
      start.setMonth(start.getMonth() - 1)
      break
    case '3m':
      start.setMonth(start.getMonth() - 3)
      break
    case '6m':
      start.setMonth(start.getMonth() - 6)
      break
    case '12m':
      start.setFullYear(start.getFullYear() - 1)
      break
    case '3y':
      start.setFullYear(start.getFullYear() - 3)
      break
    case '5y':
      start.setFullYear(start.getFullYear() - 5)
      break
  }
  return { from: toISODate(start), to: endISO }
}

export function stepValue(steps: Step[], date: string): number {
  let lo = 0
  let hi = steps.length - 1
  let ans = 0
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (steps[mid].date <= date) {
      ans = steps[mid].value
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  return ans
}

export function buildPatrimonioModel(
  movimientos: FlowMovement[],
  assets: { since: string; value: number }[],
  display: string,
  rates: Record<string, number>,
  ratesBase: string,
  sheetSteps: Step[] | null = null,
): PatrimonioModel {
  const gastos: { fecha: string; amount: number }[] = []
  const ingresos: { fecha: string; amount: number }[] = []
  const cashByDate = new Map<string, number>()
  const portByDate = new Map<string, number>()
  let earliest: string | null = null

  const note = (date: string) => {
    if (!isISODate(date)) return
    if (!earliest || date < earliest) earliest = date
  }

  for (const m of movimientos) {
    note(m.fecha)
    if (!isISODate(m.fecha)) continue
    const amount = toDisplay(Math.abs(m.cantidad), 'EUR', display, rates, ratesBase)
    if (!Number.isFinite(amount)) continue
    const kind = efectoCajaMovimiento(m)
    if (kind === 'transferencia') continue
    if (kind === 'ingreso') {
      ingresos.push({ fecha: m.fecha, amount })
      cashByDate.set(m.fecha, (cashByDate.get(m.fecha) ?? 0) + amount)
    } else {
      gastos.push({ fecha: m.fecha, amount })
      cashByDate.set(m.fecha, (cashByDate.get(m.fecha) ?? 0) - amount)
    }
  }

  const fromSheet = sheetSteps != null && sheetSteps.length > 0
  if (!fromSheet) {
    for (const asset of assets) {
      note(asset.since)
      if (!isISODate(asset.since) || !Number.isFinite(asset.value)) continue
      portByDate.set(asset.since, (portByDate.get(asset.since) ?? 0) + asset.value)
    }
  } else {
    for (const step of sheetSteps) note(step.date)
  }

  return {
    earliest,
    gastos,
    ingresos,
    cashSteps: cumulate(cashByDate),
    portfolioSteps:
      fromSheet && sheetSteps
        ? sheetSteps.map((step) => ({
            date: step.date,
            value: toDisplay(step.value, 'EUR', display, rates, ratesBase),
          }))
        : cumulate(portByDate),
    portfolioFromSheet: fromSheet,
  }
}

export function seriesFor(
  model: PatrimonioModel,
  kind: 'gasto' | 'ingreso' | 'patrimonio',
  from: string,
  to: string,
): SeriesPoint[] {
  if (kind === 'gasto') return buildFlowSeries(model.gastos, from, to)
  if (kind === 'ingreso') return buildFlowSeries(model.ingresos, from, to)
  const valueAt = model.portfolioFromSheet
    ? (date: string) => stepValue(model.portfolioSteps, date)
    : (date: string) =>
        stepValue(model.cashSteps, date) + stepValue(model.portfolioSteps, date)
  return buildLevelSeries(valueAt, from, to)
}

function toDisplay(
  amount: number,
  currency: string | undefined,
  display: string,
  rates: Record<string, number>,
  ratesBase: string,
): number {
  const from = (currency || 'EUR').toUpperCase()
  return convertAmount(amount, from, display, rates, ratesBase)
}

function cumulate(byDate: Map<string, number>): Step[] {
  const dates = [...byDate.keys()].filter(isISODate).sort()
  let run = 0
  return dates.map((date) => {
    run += byDate.get(date) ?? 0
    return { date, value: run }
  })
}

function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

function diffDays(from: string, to: string): number {
  const ms = parseISODate(to).getTime() - parseISODate(from).getTime()
  return Math.round(ms / 86_400_000)
}

function granularityFor(from: string, to: string): Granularity {
  const days = Math.max(0, diffDays(from, to))
  if (days <= 42) return 'day'
  if (days <= 200) return 'week'
  if (days <= 366 * 16) return 'month'
  return 'year'
}

function startOfBucket(d: Date, g: Granularity): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  if (g === 'year') return new Date(x.getFullYear(), 0, 1)
  if (g === 'month') return new Date(x.getFullYear(), x.getMonth(), 1)
  if (g === 'week') {
    const day = x.getDay()
    const diff = day === 0 ? -6 : 1 - day
    x.setDate(x.getDate() + diff)
    return x
  }
  return x
}

function nextBucket(start: Date, g: Granularity): Date {
  const x = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  if (g === 'day') x.setDate(x.getDate() + 1)
  else if (g === 'week') x.setDate(x.getDate() + 7)
  else if (g === 'month') x.setMonth(x.getMonth() + 1)
  else x.setFullYear(x.getFullYear() + 1)
  return x
}

function bucketEndDate(key: string, g: Granularity): string {
  const start = parseISODate(key)
  if (g === 'day') return key
  if (g === 'week') {
    const end = new Date(start)
    end.setDate(end.getDate() + 6)
    return toISODate(end)
  }
  if (g === 'month') {
    return toISODate(new Date(start.getFullYear(), start.getMonth() + 1, 0))
  }
  return `${start.getFullYear()}-12-31`
}

function iterateBuckets(
  from: string,
  to: string,
  g: Granularity,
): { key: string; end: string }[] {
  const toD = parseISODate(to)
  let cursor = startOfBucket(parseISODate(from), g)
  const out: { key: string; end: string }[] = []
  for (let i = 0; i < 500 && cursor <= toD; i++) {
    const key = toISODate(cursor)
    const rawEnd = bucketEndDate(key, g)
    out.push({ key, end: rawEnd > to ? to : rawEnd })
    cursor = nextBucket(cursor, g)
  }
  return out
}

function axisLabel(key: string, g: Granularity): string {
  const d = parseISODate(key)
  if (g === 'year') return String(d.getFullYear())
  if (g === 'month') return monthYearFmt.format(d).replace(/\./g, '')
  return dayMonthFmt.format(d).replace(/\./g, '')
}

function detailLabel(
  key: string,
  g: Granularity,
  from: string,
  to: string,
): string {
  const startISO = key < from ? from : key
  const endRaw = bucketEndDate(key, g)
  const endISO = endRaw > to ? to : endRaw
  if (startISO === endISO) return longFmt.format(parseISODate(startISO))
  if (g === 'month' && startISO === key && endISO === endRaw) {
    return monthLongFmt.format(parseISODate(key))
  }
  if (g === 'year' && startISO === key && endISO === endRaw) {
    return String(parseISODate(key).getFullYear())
  }
  const a = dayMonthFmt.format(parseISODate(startISO)).replace(/\./g, '')
  const b = dayMonthFmt.format(parseISODate(endISO)).replace(/\./g, '')
  return `${a} – ${b}`
}

function buildFlowSeries(
  rows: { fecha: string; amount: number }[],
  from: string,
  to: string,
): SeriesPoint[] {
  if (!isISODate(from) || !isISODate(to) || from > to) return []
  const g = granularityFor(from, to)
  const buckets = iterateBuckets(from, to, g)
  const sums = new Map<string, number>()
  for (const row of rows) {
    if (!isISODate(row.fecha) || row.fecha < from || row.fecha > to) continue
    const key = toISODate(startOfBucket(parseISODate(row.fecha), g))
    sums.set(key, (sums.get(key) ?? 0) + row.amount)
  }
  return buckets.map((b) => ({
    date: b.key < from ? from : b.key,
    label: axisLabel(b.key, g),
    detail: detailLabel(b.key, g, from, to),
    value: sums.get(b.key) ?? 0,
  }))
}

function buildLevelSeries(
  valueAt: (date: string) => number,
  from: string,
  to: string,
): SeriesPoint[] {
  if (!isISODate(from) || !isISODate(to) || from > to) return []
  const g = granularityFor(from, to)
  const buckets = iterateBuckets(from, to, g)
  const dates: { key: string; date: string; g: Granularity }[] = []

  if (buckets.length === 0 || buckets[0].end !== from) {
    dates.push({ key: from, date: from, g: 'day' })
  }
  for (const bucket of buckets) {
    if (dates.length > 0 && dates[dates.length - 1].date === bucket.end) continue
    dates.push({ key: bucket.key, date: bucket.end, g })
  }
  if (dates.length === 0) {
    dates.push({ key: from, date: from, g: 'day' })
  }

  return dates.map((d) => ({
    date: d.date,
    label: axisLabel(d.key, d.g),
    detail: detailLabel(d.key, d.g, from, to),
    value: valueAt(d.date),
  }))
}
