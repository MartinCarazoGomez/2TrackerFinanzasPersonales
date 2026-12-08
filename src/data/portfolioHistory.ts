import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { parseAmount, parseCsv, rowsToObjects } from '../lib/csv'
import { parseSheetDate } from './sheetsClient'

export type PortfolioEventKind =
  | 'compra'
  | 'venta'
  | 'dividendo'
  | 'aportacion'
  | 'retirada'

export type PortfolioEvent = {
  id: string
  fecha: string
  hora: string
  kind: PortfolioEventKind
  ticker: string
  nombre: string
  divisa: string
  cantidad: number
  precioUnitario: number
  importeDivisa: number
  tipoCambioEur: number
  importeEur: number
  notas: string
}

function csvUrl(spreadsheetId: string, gid: number): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&gid=${gid}&headers=1&t=${Date.now()}`
}

function kindOf(raw: string): PortfolioEventKind | null {
  const text = raw.trim().toLowerCase()
  if (text.startsWith('compra')) return 'compra'
  if (text.startsWith('venta')) return 'venta'
  if (text.startsWith('dividend')) return 'dividendo'
  if (text.startsWith('aport')) return 'aportacion'
  if (text.startsWith('retir')) return 'retirada'
  return null
}

export async function fetchPortfolioHistory(): Promise<PortfolioEvent[]> {
  const cfg = SHEETS_CONFIG.patrimonio.historial
  const res = await fetch(csvUrl(SHEETS_CONFIG.patrimonio.spreadsheetId, cfg.gid), {
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`Sheets HTTP ${res.status}`)
  const rows = rowsToObjects(parseCsv(await res.text()))
  const col = cfg.columns
  const events: PortfolioEvent[] = []

  rows.forEach((row, index) => {
    const kind = kindOf(row[col.tipo] ?? '')
    const fecha = parseSheetDate(row[col.fecha] ?? '')
    const ticker = (row[col.ticker] ?? '').trim()
    if (!kind || !fecha || !ticker) return
    const importeEur = parseAmount(row[col.importeEur] ?? '')
    const importeDivisa = parseAmount(row[col.importeDivisa] ?? '')
    events.push({
      id: `${fecha}-${ticker}-${kind}-${index}`,
      fecha,
      hora: (row[col.hora] ?? '').trim(),
      kind,
      ticker,
      nombre: (row[col.nombre] ?? '').trim(),
      divisa: (row[col.divisa] ?? 'EUR').trim().toUpperCase() || 'EUR',
      cantidad: parseAmount(row[col.cantidad] ?? ''),
      precioUnitario: parseAmount(row[col.precioUnitario] ?? ''),
      importeDivisa: Number.isFinite(importeDivisa) ? importeDivisa : 0,
      tipoCambioEur: parseAmount(row[col.tipoCambioEur] ?? ''),
      importeEur: Number.isFinite(importeEur) ? importeEur : 0,
      notas: (row[col.notas] ?? '').trim(),
    })
  })

  return events.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id))
}
