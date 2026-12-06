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

/** Icono interno: primero Subcategory, luego Category. */
function mapCategoria(subcategory: string, categoryGroup: string): Categoria {
  return (
    lookupCategory(subcategory) ??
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

export async function fetchMovimientosFromSheets(): Promise<SheetsMovimiento[]> {
  const cfg = SHEETS_CONFIG.movimientos
  const csv = await fetchSheetCsv(cfg.gid)
  const objects = rowsToObjects(parseCsv(csv))
  const col = cfg.columns

  const out: SheetsMovimiento[] = []

  objects.forEach((row, index) => {
    const datePaid = (row[col.datePaid] ?? '').slice(0, 10)
    const amountRaw = row[col.amount] ?? ''
    const amount = parseAmount(amountRaw)
    if (!datePaid || !Number.isFinite(amount) || amount === 0) return

    const merchant = row[col.merchant] ?? ''
    const categoryGroup = row[col.category] ?? ''
    const subcategory = row[col.subcategory] ?? ''
    const paymentMethod = row[col.paymentMethod] ?? ''
    const currency = (row[col.currency] ?? 'EUR').toUpperCase() || 'EUR'
    const originalRaw = row[col.originalAmount] ?? ''
    const originalAmount = parseAmount(originalRaw)
    const spread = isYes(row[col.spreadOverTime] ?? '')
    const startDate = (row[col.startDate] ?? '').slice(0, 10) || undefined
    const endDate = (row[col.endDate] ?? '').slice(0, 10) || undefined
    const daysRuleRaw = row[col.daysRule] ?? ''

    const tipo: MovimientoTipo = cfg.defaultTipo
    const categoria = mapCategoria(subcategory, categoryGroup)
    const labelBits = [merchant, subcategory || categoryGroup].filter(Boolean)
    const nota = labelBits.join(' · ') || undefined

    const id = stableId([
      datePaid,
      merchant,
      amountRaw,
      subcategory,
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
      nota,
      creadoEn: `${datePaid}T12:00:00.000Z`,
      merchant: merchant || undefined,
      paymentMethod: paymentMethod || undefined,
      currency,
      originalAmount: Number.isFinite(originalAmount)
        ? Math.abs(originalAmount)
        : undefined,
      categoryGroup: categoryGroup || undefined,
      subcategory: subcategory || undefined,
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
