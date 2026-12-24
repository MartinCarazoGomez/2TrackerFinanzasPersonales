import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { parseAmount, parseCsv, rowsToObjects } from '../lib/csv'
import { todayISO } from '../lib/format'
import type { Step } from '../lib/patrimonioSeries'
import {
  getBinanceCloses,
  getEurRates,
  getYahooCloses,
  marketForTicker,
  persistPriceCache,
  type CloseSeries,
} from './priceHistory'

export type PatrimonioSheetData = {
  /** Valor de mercado al cierre de cada día. */
  steps: Step[]
  totalEur: number
}

type Row = Record<string, string>
type Book = { qty: number; costEur: number }
type QtyStep = { date: string; qty: number }

type Holding = {
  ticker: string
  qtySteps: QtyStep[]
  /** Precio medio de compra en EUR, por si no hay cotización. */
  unitEur: number
  /** Precio de la hoja para hoy, en EUR por unidad. */
  liveUnitEur: number | null
  /** Valor Actual (EUR) de la hoja. Es el punto de hoy. */
  liveValorEur: number | null
}

type CashFlow = { date: string; delta: number }

/** Primer día con movimientos de cash en Gastos Martin. */
const CASH_TRACKING_START = '2026-11-25'
/** Ajuste orientativo solo para la gráfica: el 1 jul 2026 entró este efectivo. */
const CASH_TOPUP_DATE = '2026-07-01'
const CASH_TOPUP_EUR = 1500

type Ledger = {
  from: string | null
  cashEur: number
  /** Suma de Saldo Inicial de Cash, en EUR. Antes del 1 jul 2026 se restan 1.500 €. */
  cashInicialEur: number
  cashFrom: string
  /** Flujos de cash desde cashFrom: gastos, ingresos y operaciones de cartera. */
  cashFlows: CashFlow[]
  holdings: Holding[]
}

function parseSheetDate(raw: string | undefined): string | null {
  const t = (raw ?? '').trim()
  if (!t) return null
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t)
  if (!dmy) return null
  const d = dmy[1].padStart(2, '0')
  const m = dmy[2].padStart(2, '0')
  return `${dmy[3]}-${m}-${d}`
}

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

/** Compra y aportación entran; venta y retirada salen. */
function flowOf(tipo: string): 'in' | 'out' | 'ignore' {
  const t = tipo.trim().toLowerCase()
  if (t.startsWith('compra') || t.startsWith('aport')) return 'in'
  if (t.startsWith('venta') || t.startsWith('retir')) return 'out'
  return 'ignore'
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function eachDay(from: string, to: string): string[] {
  const out: string[] = []
  let cursor = from
  while (cursor <= to && out.length < 5000) {
    out.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return out
}

function cents(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Último valor conocido en o antes de `date`.
 * Si la serie empieza después, usa el primer cierre.
 * El cursor asume que las fechas llegan en orden.
 */
function priceCursor(series: CloseSeries | null): (date: string) => number | null {
  if (!series || series.closes.size === 0) return () => null
  const points = [...series.closes.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  let index = -1
  return (date: string) => {
    while (index + 1 < points.length && points[index + 1][0] <= date) index += 1
    if (index >= 0) return points[index][1]
    return points[0][1]
  }
}

/**
 * Efectivo al cierre de `day`, reconstruido hacia atrás desde el saldo de hoy.
 * Solo se usa desde el primer día con historial de cash.
 */
function cashCursor(flows: CashFlow[], cashToday: number): (date: string) => number {
  const byDate = new Map<string, number>()
  for (const flow of flows) {
    byDate.set(flow.date, (byDate.get(flow.date) ?? 0) + flow.delta)
  }
  const dates = [...byDate.keys()].sort()
  return (day: string) => {
    let future = 0
    for (let i = dates.length - 1; i >= 0; i--) {
      if (dates[i] <= day) break
      future += byDate.get(dates[i]) ?? 0
    }
    return cashToday - future
  }
}

/** Compra y aportación sacan efectivo; venta, retirada y dividendo lo meten. */
function cashDelta(tipo: string, eur: number): number | null {
  if (!Number.isFinite(eur)) return null
  const amount = Math.abs(eur)
  if (!(amount > 0)) return null
  const t = tipo.trim().toLowerCase()
  if (t.startsWith('compra') || t.startsWith('aport')) return -amount
  if (t.startsWith('venta') || t.startsWith('retir') || t.startsWith('dividend')) return amount
  return null
}

function sheetDay(raw: string | undefined): string | null {
  const text = (raw ?? '').trim()
  if (!text) return null
  return parseSheetDate(text.slice(0, 10)) ?? parseSheetDate(text)
}

function qtyCursor(steps: QtyStep[]): (date: string) => number {
  let index = -1
  let qty = 0
  return (date: string) => {
    while (index + 1 < steps.length && steps[index + 1].date <= date) {
      index += 1
      qty = steps[index].qty
    }
    return qty
  }
}

function collapseDays(changes: QtyStep[]): QtyStep[] {
  const out: QtyStep[] = []
  for (const change of changes) {
    const last = out[out.length - 1]
    if (last && last.date === change.date) last.qty = change.qty
    else out.push({ date: change.date, qty: change.qty })
  }
  return out
}

function cashInicialEur(rows: Row[]): number {
  const cashCol = SHEETS_CONFIG.patrimonio.efectivo.columns
  let sum = 0
  for (const row of rows) {
    const cuenta = (row[cashCol.cuenta] ?? '').trim()
    if (!cuenta) continue
    const inicial = num(row[cashCol.saldoInicial])
    if (!Number.isFinite(inicial)) continue
    const fx = num(row[cashCol.tipoCambioEur])
    const rate = Number.isFinite(fx) && fx > 0 ? fx : 1
    sum += inicial * rate
  }
  return sum
}

function gastosCashFlows(rows: Row[]): CashFlow[] {
  const col = SHEETS_CONFIG.movimientos.columns
  const out: CashFlow[] = []
  for (const row of rows) {
    const tipo = (row[col.tipoOperacion] ?? '').trim().toLowerCase()
    if (tipo.startsWith('transfer')) continue
    const date = sheetDay(row[col.datePaid])
    if (!date || date < CASH_TRACKING_START) continue
    const eur = num(row[col.amount] || row[col.originalAmount])
    if (!Number.isFinite(eur) || eur === 0) continue
    out.push({ date, delta: eur })
  }
  return out
}

function buildLedger(input: {
  posiciones: Row[]
  historial: Row[]
  cripto: Row[]
  efectivo: Row[]
  gastos: Row[]
}): Ledger {
  const cfg = SHEETS_CONFIG.patrimonio
  const posCol = cfg.posiciones.columns
  const histCol = cfg.historial.columns
  const criptoCol = cfg.cripto.columns
  const cashCol = cfg.efectivo.columns

  const live = new Map<string, { qty: number; valor: number; since: string | null }>()
  const takeLive = (
    rows: Row[],
    tickerKey: string,
    qtyKey: string,
    valorKey: string,
    sinceKey?: string,
  ) => {
    for (const row of rows) {
      let ticker = (row[tickerKey] ?? '').trim()
      if (!ticker) {
        const first = (Object.values(row)[0] ?? '').trim()
        if (/^[A-Za-z0-9:.][A-Za-z0-9:.-]{1,24}$/.test(first)) ticker = first
      }
      if (!ticker) continue
      const qty = num(row[qtyKey])
      const valor = num(row[valorKey])
      const since = sinceKey ? parseSheetDate(row[sinceKey]) : null
      const prev = live.get(ticker) ?? { qty: 0, valor: 0, since: null as string | null }
      live.set(ticker, {
        qty: prev.qty + (Number.isFinite(qty) ? qty : 0),
        valor: prev.valor + (Number.isFinite(valor) ? valor : 0),
        since: !prev.since
          ? since
          : !since
            ? prev.since
            : since < prev.since
              ? since
              : prev.since,
      })
    }
  }
  takeLive(input.posiciones, posCol.ticker, posCol.cantidad, posCol.valorEur)
  takeLive(
    input.cripto,
    criptoCol.ticker,
    criptoCol.cantidad,
    criptoCol.valorEur,
    criptoCol.fechaCompra,
  )

  let cashEur = 0
  for (const row of input.efectivo) {
    const valor = num(row[cashCol.valorEur])
    if (Number.isFinite(valor)) cashEur += valor
  }
  const inicialEur = cashInicialEur(input.efectivo)

  const ops = input.historial
    .map((row) => ({
      fecha: sheetDay(row[histCol.fecha]) ?? '',
      hora: row[histCol.hora] ?? '',
      tipo: row[histCol.tipo] ?? '',
      ticker: (row[histCol.ticker] ?? '').trim(),
      cantidad: num(row[histCol.cantidad]),
      eur: num(row[histCol.importeEur]),
    }))
    .filter((op) => /^\d{4}-\d{2}-\d{2}$/.test(op.fecha) && op.ticker)
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))

  const book = new Map<string, Book>()
  const changes = new Map<string, QtyStep[]>()
  const cashFlows: CashFlow[] = []
  let from: string | null = null

  for (const op of ops) {
    const delta = cashDelta(op.tipo, op.eur)
    if (delta != null && op.fecha >= CASH_TRACKING_START) {
      cashFlows.push({ date: op.fecha, delta })
    }
    const flow = flowOf(op.tipo)
    if (flow === 'ignore') continue
    const shares = Number.isFinite(op.cantidad) ? Math.abs(op.cantidad) : 0
    if (shares <= 0) continue
    if (!from || op.fecha < from) from = op.fecha
    const prev = book.get(op.ticker) ?? { qty: 0, costEur: 0 }
    const unit = Number.isFinite(op.eur) ? Math.abs(op.eur) / shares : prev.qty > 0 ? prev.costEur / prev.qty : 0
    let next: Book
    if (flow === 'in') {
      const qty = prev.qty + shares
      const costEur = prev.costEur + unit * shares
      next = { qty, costEur }
    } else {
      const avg = prev.qty > 0 ? prev.costEur / prev.qty : unit
      const qty = Math.max(0, prev.qty - shares)
      next = { qty, costEur: qty * avg }
    }
    book.set(op.ticker, next)
    const list = changes.get(op.ticker) ?? []
    list.push({ date: op.fecha, qty: next.qty })
    changes.set(op.ticker, list)
  }

  const traded = new Set(changes.keys())
  const holdings: Holding[] = []

  for (const [ticker, list] of changes) {
    const pos = book.get(ticker) ?? { qty: 0, costEur: 0 }
    const open = live.get(ticker)
    const unitEur = pos.qty > 1e-8 ? pos.costEur / pos.qty : 0
    holdings.push({
      ticker,
      qtySteps: collapseDays(list),
      unitEur,
      liveUnitEur: open && open.qty > 0 ? open.valor / open.qty : null,
      liveValorEur: open && open.qty > 0 ? open.valor : null,
    })
  }

  for (const [ticker, open] of live) {
    if (traded.has(ticker) || open.qty <= 1e-8) continue
    const start = open.since ?? from ?? todayISO()
    if (!from || start < from) from = start
    holdings.push({
      ticker,
      qtySteps: [{ date: start, qty: open.qty }],
      unitEur: open.valor / open.qty,
      liveUnitEur: open.valor / open.qty,
      liveValorEur: open.valor,
    })
  }

  cashFlows.push(...gastosCashFlows(input.gastos))

  return {
    from,
    cashEur,
    cashInicialEur: inicialEur,
    cashFrom: CASH_TRACKING_START,
    cashFlows,
    holdings,
  }
}

async function valueLedger(ledger: Ledger): Promise<PatrimonioSheetData> {
  const to = todayISO()
  const from = ledger.from ?? (ledger.holdings.length > 0 ? to : null)
  if (!from) return { steps: [], totalEur: 0 }

  const markets = await Promise.all(
    ledger.holdings.map(async (holding) => {
      const market = marketForTicker(holding.ticker)
      if (!market) return null
      if (market.kind === 'binance') return getBinanceCloses(market.id, from, to)
      return getYahooCloses(market.id, from, to)
    }),
  )

  const currencies = new Set<string>()
  for (const series of markets) {
    if (series && series.currency !== 'EUR') currencies.add(series.currency)
  }
  const fxEntries = await Promise.all(
    [...currencies].map(async (currency) => {
      const rates = await getEurRates(currency, from, to)
      return [currency, priceCursor(rates)] as const
    }),
  )
  const fx = new Map(fxEntries)
  persistPriceCache()

  const qtyAt = ledger.holdings.map((holding) => qtyCursor(holding.qtySteps))
  const priceAt = markets.map((series) => priceCursor(series))
  const currencyAt = markets.map((series) => series?.currency ?? 'EUR')
  const trackedCashAt = cashCursor(ledger.cashFlows, ledger.cashEur)
  const cashAt = (day: string) => {
    if (day >= ledger.cashFrom) return trackedCashAt(day)
    if (day < CASH_TOPUP_DATE) return ledger.cashInicialEur - CASH_TOPUP_EUR
    return ledger.cashInicialEur
  }

  const steps: Step[] = []
  for (const day of eachDay(from, to)) {
    let sum = cashAt(day)
    ledger.holdings.forEach((holding, i) => {
      const qty = qtyAt[i](day)
      if (qty <= 1e-8) return
      if (day === to && holding.liveValorEur != null) {
        sum += holding.liveValorEur
        return
      }
      const price = priceAt[i](day)
      const currency = currencyAt[i]
      const rate = currency === 'EUR' ? 1 : fx.get(currency)?.(day)
      if (price != null && rate != null) {
        sum += qty * price * rate
        return
      }
      const book = day === to && holding.liveUnitEur != null ? holding.liveUnitEur : holding.unitEur
      sum += qty * book
    })
    steps.push({ date: day, value: cents(sum) })
  }

  const totalEur = steps.length > 0 ? steps[steps.length - 1].value : 0
  return { steps, totalEur }
}

export async function fetchPatrimonioSheet(): Promise<PatrimonioSheetData> {
  const cfg = SHEETS_CONFIG.patrimonio
  const id = cfg.spreadsheetId
  const [posiciones, historial, cripto, efectivo, gastos] = await Promise.all([
    fetchRows(id, cfg.posiciones.gid),
    fetchRows(id, cfg.historial.gid),
    fetchRows(id, cfg.cripto.gid),
    fetchRows(id, cfg.efectivo.gid),
    fetchRows(SHEETS_CONFIG.spreadsheetId, SHEETS_CONFIG.movimientos.gid),
  ])
  return valueLedger(
    buildLedger({ posiciones, historial, cripto, efectivo, gastos }),
  )
}
