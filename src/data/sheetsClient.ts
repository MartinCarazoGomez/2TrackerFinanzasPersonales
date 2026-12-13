import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { parseAmount, parseCsv, rowsToObjects } from '../lib/csv'
import type {
  Categoria,
  DaysRule,
  Movimiento,
  MovimientoTipo,
} from '../types/movimientos'

function csvUrl(gid: number): string {
  const id = SHEETS_CONFIG.spreadsheetId
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&gid=${gid}&headers=1&t=${Date.now()}`
}

async function fetchSheetCsv(gid: number): Promise<string> {
  const res = await fetch(csvUrl(gid), { cache: 'no-store' })
  if (!res.ok) throw new Error(`Sheets HTTP ${res.status}`)
  return res.text()
}

function norm(s: string): string {
  return s.trim().toLowerCase()
}

function isYes(raw: string): boolean {
  const t = norm(raw)
  return SHEETS_CONFIG.movimientos.spreadYesValues.some((v) => norm(v) === t)
}

function mapDaysRule(raw: string): DaysRule {
  const t = norm(raw)
  const { weekdaysOnly, allDays } = SHEETS_CONFIG.movimientos.daysRules
  if (weekdaysOnly.some((v) => norm(v) === t)) return 'weekdays_only'
  if (allDays.some((v) => norm(v) === t)) return 'all_days'
  return 'weekdays_only'
}

/** ISO YYYY-MM-DD o fechas de hoja DD/MM/YYYY · D/M/YYYY. */
export function parseSheetDate(raw: string): string | null {
  const t = raw.trim()
  if (!t) return null

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`

  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t)
  if (dmy) {
    const d = dmy[1].padStart(2, '0')
    const m = dmy[2].padStart(2, '0')
    const y = dmy[3]
    return `${y}-${m}-${d}`
  }

  return null
}

function lookupCategory(raw: string): Categoria | null {
  if (!raw.trim()) return null
  const cfg = SHEETS_CONFIG.movimientos
  const direct = cfg.categoryMap[raw as keyof typeof cfg.categoryMap]
  if (direct) return direct as Categoria
  const hit = Object.entries(cfg.categoryMap).find(
    ([k]) => norm(k) === norm(raw),
  )
  return hit ? (hit[1] as Categoria) : null
}

/** Icono interno: Qué → Detalle → Persona / Situación → fallback. */
function mapCategoria(
  subcategory: string,
  detail: string,
  categoryGroup: string,
): Categoria {
  return (
    lookupCategory(subcategory) ??
    lookupCategory(detail) ??
    lookupCategory(categoryGroup) ??
    (SHEETS_CONFIG.movimientos.fallbackCategory as Categoria)
  )
}

function stableId(parts: string[]): string {
  const base = parts.join('|')
  let h = 0
  for (let i = 0; i < base.length; i++) {
    h = (Math.imul(31, h) + base.charCodeAt(i)) | 0
  }
  return `sheets-${(h >>> 0).toString(16)}`
}

export type SheetsMovimiento = Movimiento & { source: 'sheets' }

async function fetchListasColumn(
  range: string,
  skipHeaders: string[] = [],
): Promise<string[]> {
  const id = SHEETS_CONFIG.spreadsheetId
  const { gid } = SHEETS_CONFIG.listas
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&gid=${gid}&range=${encodeURIComponent(range)}&t=${Date.now()}`
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`Sheets Listas HTTP ${res.status}`)
  const rows = parseCsv(await res.text())
  const skip = new Set(skipHeaders.map((h) => norm(h)))
  const seen = new Set<string>()
  const out: string[] = []
  for (const row of rows) {
    const value = (row[0] ?? '').trim()
    if (!value) continue
    if (skip.has(norm(value))) continue
    const key = norm(value)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

/** Método de Pago de Listas!B2:B100 (Revolut, BBVA, Bizum…). */
export async function fetchMetodosPagoFromListas(): Promise<string[]> {
  return fetchListasColumn(SHEETS_CONFIG.listas.metodosPagoRange, [
    'Método de Pago',
    'Metodo de Pago',
  ])
}

/** Bancos de Listas!J2:J100 (orden de la hoja, sin vacíos). */
export async function fetchBancosFromListas(): Promise<string[]> {
  return fetchListasColumn(SHEETS_CONFIG.listas.bancosRange, ['Bancos'])
}

export async function fetchMovimientosFromSheets(): Promise<SheetsMovimiento[]> {
  const cfg = SHEETS_CONFIG.movimientos
  const csv = await fetchSheetCsv(cfg.gid)
  const objects = rowsToObjects(parseCsv(csv))
  const col = cfg.columns

  const out: SheetsMovimiento[] = []

  objects.forEach((row, index) => {
    const datePaid = parseSheetDate(row[col.datePaid] ?? '')
    const dateAccrual = parseSheetDate(row[col.dateAccrual] ?? '')
    const amountRaw = row[col.amount] ?? ''
    const amount = parseAmount(amountRaw)
    if (!datePaid || !Number.isFinite(amount) || amount === 0) return

    const merchant = row[col.merchant] ?? ''
    const description = row[col.description] ?? ''
    const categoryGroup = row[col.category] ?? ''
    const subcategory = row[col.subcategory] ?? ''
    const detail = row[col.detail] ?? ''
    const paymentMethod = row[col.paymentMethod] ?? ''
    const transferFrom = row[col.transferFrom] ?? ''
    const transferTo = row[col.transferTo] ?? ''
    const currency = (row[col.currency] ?? 'EUR').toUpperCase() || 'EUR'
    const originalRaw = row[col.originalAmount] ?? ''
    const originalAmount = parseAmount(originalRaw)
    const spread = isYes(row[col.spreadOverTime] ?? '')
    const startDate = parseSheetDate(row[col.startDate] ?? '') || undefined
    const endDate = parseSheetDate(row[col.endDate] ?? '') || undefined
    const daysRuleRaw = row[col.daysRule] ?? ''

    const tipo: MovimientoTipo = amount < 0 ? 'gasto' : 'ingreso'
    const categoria = mapCategoria(subcategory, detail, categoryGroup)
    const labelBits = [merchant, detail || subcategory || categoryGroup].filter(
      Boolean,
    )
    const nota = labelBits.join(' · ') || undefined

    const id = stableId([
      datePaid,
      merchant,
      amountRaw,
      subcategory,
      detail,
      startDate ?? '',
      endDate ?? '',
      String(index),
    ])

    out.push({
      id,
      source: 'sheets',
      tipo,
      cantidad: Math.abs(amount),
      categoria,
      fecha: datePaid,
      fechaDevengo: dateAccrual || undefined,
      nota,
      creadoEn: `${datePaid}T12:00:00.000Z`,
      merchant: merchant || undefined,
      description: description || undefined,
      paymentMethod: paymentMethod || undefined,
      transferFrom: transferFrom || undefined,
      transferTo: transferTo || undefined,
      currency,
      originalAmount: Number.isFinite(originalAmount)
        ? Math.abs(originalAmount)
        : undefined,
      categoryGroup: categoryGroup || undefined,
      subcategory: subcategory || undefined,
      detail: detail || undefined,
      spreadOverTime: spread,
      startDate: spread ? startDate : undefined,
      endDate: spread ? endDate : undefined,
      daysRule: spread ? mapDaysRule(daysRuleRaw) : undefined,
      personas: [],
    })
  })

  return out.sort((a, b) => {
    const byFecha = b.fecha.localeCompare(a.fecha)
    if (byFecha !== 0) return byFecha
    return b.creadoEn.localeCompare(a.creadoEn)
  })
}
