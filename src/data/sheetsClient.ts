import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { parseAmount, parseCsv, rowsToObjects } from '../lib/csv'
import type { Categoria, Movimiento, MovimientoTipo } from '../types/movimientos'

function csvUrl(gid: number): string {
  const id = SHEETS_CONFIG.spreadsheetId
  // gviz permite CORS desde el navegador (iPhone / GitHub Pages)
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&gid=${gid}&headers=1&t=${Date.now()}`
}

async function fetchSheetCsv(gid: number): Promise<string> {
  const res = await fetch(csvUrl(gid), { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`Sheets HTTP ${res.status}`)
  }
  return res.text()
}

function norm(s: string): string {
  return s.trim().toLowerCase()
}

function mapTipo(typeRaw: string): MovimientoTipo {
  const cfg = SHEETS_CONFIG.movimientos
  const t = norm(typeRaw)
  if (cfg.ingresoTypeValues.some((v) => norm(v) === t)) return 'ingreso'
  if (cfg.gastoTypeValues.some((v) => norm(v) === t)) return 'gasto'
  return cfg.defaultTipo
}

function mapCategoria(raw: string): Categoria {
  const cfg = SHEETS_CONFIG.movimientos
  const direct = cfg.categoryMap[raw as keyof typeof cfg.categoryMap]
  if (direct) return direct as Categoria
  // match case-insensitive
  const hit = Object.entries(cfg.categoryMap).find(
    ([k]) => norm(k) === norm(raw),
  )
  return (hit?.[1] ?? cfg.fallbackCategory) as Categoria
}

function stableId(parts: string[]): string {
  const base = parts.join('|')
  // hash corto estable (no crypto, suficiente para filas)
  let h = 0
  for (let i = 0; i < base.length; i++) {
    h = (Math.imul(31, h) + base.charCodeAt(i)) | 0
  }
  return `sheets-${(h >>> 0).toString(16)}`
}

export type SheetsMovimiento = Movimiento & {
  source: 'sheets'
  merchant?: string
  paymentMethod?: string
  expenseKind?: string
}

export async function fetchMovimientosFromSheets(): Promise<SheetsMovimiento[]> {
  const cfg = SHEETS_CONFIG.movimientos
  const csv = await fetchSheetCsv(cfg.gid)
  const objects = rowsToObjects(parseCsv(csv))
  const col = cfg.columns

  const out: SheetsMovimiento[] = []

  objects.forEach((row, index) => {
    const date = row[col.date] ?? ''
    const amountRaw = row[col.amount] ?? ''
    const amount = parseAmount(amountRaw)
    if (!date || !Number.isFinite(amount) || amount === 0) return

    const merchant = row[col.merchant] ?? ''
    const description = row[col.description] ?? ''
    const categoryRaw = row[col.category] ?? ''
    const paymentMethod = row[col.paymentMethod] ?? ''
    const typeRaw = row[col.type] ?? ''
    const tipo = mapTipo(typeRaw)
    const categoria = mapCategoria(categoryRaw)
    const nota = [merchant, description].filter(Boolean).join(' · ') || undefined

    const id = stableId([
      date,
      merchant,
      description,
      amountRaw,
      String(index),
    ])

    out.push({
      id,
      source: 'sheets',
      tipo,
      cantidad: Math.abs(amount),
      categoria,
      fecha: date.slice(0, 10),
      nota,
      creadoEn: `${date}T12:00:00.000Z`,
      merchant: merchant || undefined,
      paymentMethod: paymentMethod || undefined,
      expenseKind: typeRaw || undefined,
      personas: [],
    })
  })

  return out.sort((a, b) => {
    const byFecha = b.fecha.localeCompare(a.fecha)
    if (byFecha !== 0) return byFecha
    return b.creadoEn.localeCompare(a.creadoEn)
  })
}
