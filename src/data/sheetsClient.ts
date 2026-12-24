import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { parseAmount, parseCsv, rowsToObjects } from '../lib/csv'
import { compareMasRecientePrimero, parseSheetTime } from '../lib/movimientoSort'
import { describeNetworkError, describeSheetsHttpFailure } from './sheetsHttp'
import type {
  Categoria,
  DaysRule,
  Movimiento,
  MovimientoTipo,
} from '../types/movimientos'
import {
  clasificarTipoMovimiento,
  deudaSentidoFromSigned,
  tipoOperacionFromSheet,
} from '../types/movimientos'

function csvUrl(gid: number): string {
  const id = SHEETS_CONFIG.spreadsheetId
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&gid=${gid}&headers=1&t=${Date.now()}`
}

async function fetchSheetCsv(gid: number): Promise<string> {
  try {
    const res = await fetch(csvUrl(gid), { cache: 'no-store' })
    const text = await res.text()
    if (!res.ok) {
      throw new Error(
        describeSheetsHttpFailure({
          step: `leer hoja gid ${gid}`,
          res,
          text,
          fallback: 'No se pudo leer Google Sheets.',
        }),
      )
    }
    if (!text.trim()) {
      throw new Error(`Paso: leer hoja gid ${gid} · la hoja devolvió vacío`)
    }
    if (text.trim().startsWith('<')) {
      throw new Error(
        describeSheetsHttpFailure({
          step: `leer hoja gid ${gid}`,
          res,
          text,
          fallback:
            'Sheets devolvió HTML. La hoja tiene que seguir en “cualquier persona con el enlace”.',
        }),
      )
    }
    return text
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Paso:')) throw err
    throw new Error(describeNetworkError(`leer hoja gid ${gid}`, err))
  }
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

/** Catálogo de opciones de la pestaña Listas (orden de la hoja). */
export type ListasCatalog = {
  tiposOperacion: string[]
  personas: string[]
  metodosPago: string[]
  monedas: string[]
  ques: string[]
  /** Detalle agrupado por Qué (Editable) — columnas I+J. */
  detailsByQue: Record<string, string[]>
  bancos: string[]
  repartir: string[]
  reglasDias: string[]
  /** 1 unidad de esa moneda → EUR (columna Tipo de Cambio a EUR). */
  tipoCambios: Record<string, number>
}

function uniquePreserveOrder(
  values: Iterable<string>,
  skipHeaders: string[] = [],
): string[] {
  const skip = new Set(skipHeaders.map((h) => norm(h)))
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of values) {
    const value = raw.trim()
    if (!value) continue
    if (skip.has(norm(value))) continue
    const key = norm(value)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

function colValues(
  objects: Record<string, string>[],
  header: string,
): string[] {
  return objects.map((row) => row[header] ?? '')
}

/**
 * Lee toda la pestaña Listas de una vez.
 * A Tipo | B Persona | C Método | D Moneda | H Qué únicos | I+J Qué/Detalle | K Bancos
 */
export async function fetchListasCatalog(): Promise<ListasCatalog> {
  const cfg = SHEETS_CONFIG.listas
  const col = cfg.columns
  const csv = await fetchSheetCsv(cfg.gid)
  const objects = rowsToObjects(parseCsv(csv))

  const detailsByQue: Record<string, string[]> = {}
  const detailSeen = new Map<string, Set<string>>()
  for (const row of objects) {
    const que = (row[col.queEditable] ?? '').trim()
    const detalle = (row[col.detalle] ?? '').trim()
    if (!que || !detalle) continue
    const queKey = norm(que)
    let set = detailSeen.get(queKey)
    if (!set) {
      set = new Set()
      detailSeen.set(queKey, set)
      detailsByQue[que] = []
    }
    if (set.has(norm(detalle))) continue
    set.add(norm(detalle))
    // Conserva la clave con la capitalización de la primera aparición.
    const bagKey =
      Object.keys(detailsByQue).find((k) => norm(k) === queKey) ?? que
    detailsByQue[bagKey].push(detalle)
  }

  const tipoCambios: Record<string, number> = { EUR: 1 }
  for (const row of objects) {
    const mon = (row[col.moneda] ?? '').trim().toUpperCase()
    const fx = parseAmount(row[col.tipoCambioEur] ?? '')
    if (!mon || !Number.isFinite(fx) || fx <= 0) continue
    if (tipoCambios[mon] == null) tipoCambios[mon] = fx
  }

  return {
    tiposOperacion: uniquePreserveOrder(
      colValues(objects, col.tipoOperacion),
      [col.tipoOperacion],
    ),
    personas: uniquePreserveOrder(colValues(objects, col.persona), [
      col.persona,
    ]),
    metodosPago: uniquePreserveOrder(colValues(objects, col.metodoPago), [
      col.metodoPago,
      'Metodo de Pago',
    ]),
    monedas: uniquePreserveOrder(
      colValues(objects, col.moneda).map((m) => m.toUpperCase()),
      [col.moneda],
    ),
    ques: uniquePreserveOrder(colValues(objects, col.queUnicos), [
      col.queUnicos,
      'Qué',
    ]),
    detailsByQue,
    bancos: uniquePreserveOrder(colValues(objects, col.bancos), [col.bancos]),
    repartir: uniquePreserveOrder(colValues(objects, col.repartir), [
      col.repartir,
    ]),
    reglasDias: uniquePreserveOrder(colValues(objects, col.reglaDias), [
      col.reglaDias,
    ]),
    tipoCambios,
  }
}

/** @deprecated Preferir fetchListasCatalog().metodosPago */
export async function fetchMetodosPagoFromListas(): Promise<string[]> {
  const catalog = await fetchListasCatalog()
  return catalog.metodosPago
}

/** @deprecated Preferir fetchListasCatalog().bancos */
export async function fetchBancosFromListas(): Promise<string[]> {
  const catalog = await fetchListasCatalog()
  return catalog.bancos
}

export async function fetchMovimientosFromSheets(): Promise<SheetsMovimiento[]> {
  const cfg = SHEETS_CONFIG.movimientos
  const csv = await fetchSheetCsv(cfg.gid)
  const objects = rowsToObjects(parseCsv(csv))
  const col = cfg.columns

  const out: SheetsMovimiento[] = []

  objects.forEach((row, index) => {
    const datePaid = parseSheetDate(row[col.datePaid] ?? '')
    const hora = parseSheetTime(row[col.horaRegistro] ?? '')
    const dateAccrual = parseSheetDate(row[col.dateAccrual] ?? '')
    const amountRaw = row[col.amount] ?? ''
    const originalRaw = row[col.originalAmount] ?? ''
    const amountEur = parseAmount(amountRaw)
    const originalAmount = parseAmount(originalRaw)
    const amount = Number.isFinite(amountEur) && amountEur !== 0
      ? amountEur
      : originalAmount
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
    const spread = isYes(row[col.spreadOverTime] ?? '')
    const startDate = parseSheetDate(row[col.startDate] ?? '') || undefined
    const endDate = parseSheetDate(row[col.endDate] ?? '') || undefined
    const daysRuleRaw = row[col.daysRule] ?? ''

    const amountSigned =
      Number.isFinite(originalAmount) && originalAmount !== 0
        ? originalAmount
        : amount
    const tipoFromCol =
      tipoOperacionFromSheet(row[col.tipoOperacion] ?? '') ?? undefined
    const tipo: MovimientoTipo =
      tipoFromCol ??
      clasificarTipoMovimiento({
        transferFrom: transferFrom || undefined,
        transferTo: transferTo || undefined,
        subcategory: subcategory || undefined,
        detail: detail || undefined,
        description: description || undefined,
        categoryGroup: categoryGroup || undefined,
        amountSigned,
      })
    const deudaSentido =
      tipo === 'deuda' ? deudaSentidoFromSigned(amountSigned) : undefined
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
      deudaSentido,
      cantidad: Math.abs(amount),
      categoria,
      fecha: datePaid,
      hora,
      fechaDevengo: dateAccrual || undefined,
      nota,
      creadoEn: `${datePaid}T${hora ?? '00:00:00'}`,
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

  return out.sort(compareMasRecientePrimero)
}
