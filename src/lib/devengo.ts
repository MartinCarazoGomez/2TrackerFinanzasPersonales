import type { DaysRule, Devengo, Movimiento } from '../types/movimientos'

function parseISODate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

function toISODate(d: Date): string {
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${mo}-${day}`
}

function isWeekday(d: Date): boolean {
  const day = d.getDay()
  return day >= 1 && day <= 5
}

function eligibleDay(d: Date, rule: DaysRule): boolean {
  if (rule === 'weekdays_only') return isWeekday(d)
  return true
}

function enumerateEligibleDays(
  startISO: string,
  endISO: string,
  rule: DaysRule,
): string[] {
  const start = parseISODate(startISO)
  const end = parseISODate(endISO)
  if (!start || !end || end < start) return []

  const out: string[] = []
  const cur = new Date(start)
  while (cur <= end) {
    if (eligibleDay(cur, rule)) out.push(toISODate(cur))
    cur.setDate(cur.getDate() + 1)
  }
  return out
}

/**
 * Convierte movimientos de caja en líneas devengadas.
 * - Sin prorrateo: 1 línea el día de pago.
 * - Con prorrateo: reparte el importe a partes iguales en los días elegibles.
 */
export function buildDevengos(movimientos: Movimiento[]): Devengo[] {
  const result: Devengo[] = []

  for (const m of movimientos) {
    if (!m.spreadOverTime || !m.startDate || !m.endDate) {
      result.push({
        id: `${m.id}::cash`,
        parentId: m.id,
        tipo: m.tipo,
        cantidad: m.cantidad,
        categoria: m.categoria,
        fecha: m.fecha,
        merchant: m.merchant,
        currency: m.currency,
        nota: m.nota,
        fromSpread: false,
      })
      continue
    }

    const rule: DaysRule = m.daysRule ?? 'all_days'
    const days = enumerateEligibleDays(m.startDate, m.endDate, rule)
    if (days.length === 0) {
      result.push({
        id: `${m.id}::fallback`,
        parentId: m.id,
        tipo: m.tipo,
        cantidad: m.cantidad,
        categoria: m.categoria,
        fecha: m.fecha,
        merchant: m.merchant,
        currency: m.currency,
        nota: m.nota,
        fromSpread: true,
      })
      continue
    }

    const each = m.cantidad / days.length
    days.forEach((fecha, i) => {
      result.push({
        id: `${m.id}::d${i}`,
        parentId: m.id,
        tipo: m.tipo,
        cantidad: each,
        categoria: m.categoria,
        fecha,
        merchant: m.merchant,
        currency: m.currency,
        nota: m.nota,
        fromSpread: true,
      })
    })
  }

  return result.sort((a, b) => {
    const byFecha = b.fecha.localeCompare(a.fecha)
    if (byFecha !== 0) return byFecha
    return b.id.localeCompare(a.id)
  })
}
