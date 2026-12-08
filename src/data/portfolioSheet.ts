import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { parseAmount, parseCsv, rowsToObjects } from '../lib/csv'
import { parseSheetDate } from './sheetsClient'
import type { ActivoTipo, Holding } from '../types/portfolio'

export type SheetHolding = Holding & {
  origen: 'sheets'
  /** Valor Actual (EUR) de la hoja. */
  valorEur: number
  /** Valor Actual en la divisa del título. */
  valorOrigen: number | null
  /** Coste en euros, a precio medio de las compras. */
  costeEur: number | null
  mercado?: string
  broker?: string
}

type Row = Record<string, string>

function csvUrl(spreadsheetId: string, gid: number): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&gid=${gid}&headers=1&t=${Date.now()}`
}

async function fetchRows(spreadsheetId: string, gid: number): Promise<Row[]> {
  const res = await fetch(csvUrl(spreadsheetId, gid), { cache: 'no-store' })
  if (!res.ok) throw new Error(`Sheets HTTP ${res.status}`)
  return rowsToObjects(parseCsv(await res.text()))
}

function num(raw: string | undefined): number {
  if (!raw || !raw.trim()) return NaN
  return parseAmount(raw)
}

/** Si la cabecera Ticker se ha roto, el símbolo sigue en la primera columna. */
function tickerOf(row: Row, header: string): string {
  const named = (row[header] ?? '').trim()
  if (named) return named
  const first = (Object.values(row)[0] ?? '').trim()
  if (/^[A-Za-z0-9:.][A-Za-z0-9:.-]{1,24}$/.test(first)) return first
  return ''
}

function tipoAccion(ticker: string, name: string): ActivoTipo {
  const t = ticker.toUpperCase()
  const n = name.toLowerCase()
  if (n.includes('etf') || n.includes('ucits') || t.includes('VUSA')) return 'etf'
  if (/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(t)) return 'otro'
  return 'accion'
}

function holding(input: {
  id: string
  symbol: string
  name: string
  tipo: ActivoTipo
  cantidad: number
  precioMedio: number
  moneda: string
  valorEur: number
  valorOrigen: number
  costeEur: number
  nota?: string
  mercado?: string
  broker?: string
  creadoEn?: string
}): SheetHolding | null {
  if (!input.symbol || !Number.isFinite(input.cantidad) || input.cantidad <= 0) return null
  const valorEur = Number.isFinite(input.valorEur) ? input.valorEur : 0
  return {
    id: input.id,
    symbol: input.symbol,
    name: input.name || input.symbol,
    tipo: input.tipo,
    cantidad: input.cantidad,
    precioMedio: Number.isFinite(input.precioMedio) ? input.precioMedio : undefined,
    moneda: (input.moneda || 'EUR').toUpperCase(),
    nota: input.nota || undefined,
    creadoEn: input.creadoEn
      ? `${input.creadoEn}T00:00:00.000Z`
      : '1970-01-01T00:00:00.000Z',
    origen: 'sheets',
    valorEur,
    valorOrigen: Number.isFinite(input.valorOrigen) ? input.valorOrigen : null,
    costeEur: Number.isFinite(input.costeEur) && input.costeEur > 0 ? input.costeEur : null,
    mercado: input.mercado || undefined,
    broker: input.broker || undefined,
  }
}

function costeOf(row: Row, costeKey: string | undefined, gainKey: string, valor: number): number {
  const coste = costeKey ? num(row[costeKey]) : NaN
  if (Number.isFinite(coste) && coste > 0) return coste
  const gain = num(row[gainKey])
  if (Number.isFinite(gain) && Number.isFinite(valor)) return valor - gain
  return NaN
}

export async function fetchPortfolioSheet(): Promise<SheetHolding[]> {
  const cfg = SHEETS_CONFIG.patrimonio
  const id = cfg.spreadsheetId
  const [acciones, cripto, efectivo] = await Promise.all([
    fetchRows(id, cfg.posiciones.gid),
    fetchRows(id, cfg.cripto.gid),
    fetchRows(id, cfg.efectivo.gid),
  ])

  const out: SheetHolding[] = []
  const pos = cfg.posiciones.columns
  for (const row of acciones) {
    const symbol = tickerOf(row, pos.ticker)
    const name = (row[pos.nombre] ?? '').trim()
    const item = holding({
      id: `sheets-accion-${symbol}`,
      symbol,
      name,
      tipo: tipoAccion(symbol, name),
      cantidad: num(row[pos.cantidad]),
      precioMedio: num(row[pos.precioMedio]),
      moneda: row[pos.divisa] ?? 'EUR',
      valorEur: num(row[pos.valorEur]),
      valorOrigen: num(row[pos.valorDivisa]),
      costeEur: costeOf(row, pos.costeEur, pos.gananciaEur, num(row[pos.valorEur])),
      nota: row[pos.notas] ?? row.Notas,
      mercado: (row[pos.mercado] ?? '').trim() || undefined,
      broker: (row[pos.broker] ?? '').trim() || undefined,
    })
    if (item) out.push(item)
  }

  const cry = cfg.cripto.columns
  for (const row of cripto) {
    const symbol = tickerOf(row, cry.ticker)
    const item = holding({
      id: `sheets-cripto-${symbol}`,
      symbol,
      name: (row[cry.nombre] ?? '').trim(),
      tipo: 'crypto',
      cantidad: num(row[cry.cantidad]),
      precioMedio: num(row[cry.precioMedio]),
      moneda: row[cry.divisa] ?? 'USD',
      valorEur: num(row[cry.valorEur]),
      valorOrigen: num(row[cry.valorDivisa]),
      costeEur: costeOf(row, undefined, cry.gananciaEur, num(row[cry.valorEur])),
      nota: row[cry.notas] ?? row.Notas,
      broker: (row[cry.plataforma] ?? '').trim() || undefined,
      mercado: 'Cripto',
      creadoEn: parseSheetDate(row[cry.fechaCompra] ?? '') ?? undefined,
    })
    if (item) out.push(item)
  }

  const cash = cfg.efectivo.columns
  for (const row of efectivo) {
    const cuenta = (row[cash.cuenta] ?? '').trim()
    const divisa = (row[cash.divisa] ?? 'EUR').trim().toUpperCase() || 'EUR'
    const tipoCuenta = (row[cash.tipo] ?? '').trim()
    const notas = (row[cash.notas] ?? '').trim()
    const saldo = num(row[cash.saldo])
    const valorEur = num(row[cash.valorEur])
    // La hoja usa “Saldo Actual”; si viniera vacío, usa el valor en EUR.
    const cantidad = Number.isFinite(saldo)
      ? saldo
      : Number.isFinite(valorEur)
        ? valorEur
        : NaN
    if (!cuenta && !Number.isFinite(cantidad)) continue
    if (!Number.isFinite(cantidad) || cantidad <= 0) continue
    const item = holding({
      id: `sheets-cash-${cuenta || 'cuenta'}-${divisa}`,
      symbol: divisa,
      name: cuenta || divisa,
      tipo: 'divisa',
      cantidad,
      precioMedio: 1,
      moneda: divisa,
      valorEur: Number.isFinite(valorEur) ? valorEur : cantidad,
      valorOrigen: cantidad,
      costeEur: NaN,
      nota: [tipoCuenta, notas].filter(Boolean).join(' · ') || undefined,
    })
    if (item) out.push(item)
  }

  return out
}
