import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const csvPath = path.join(__dirname, 'constituents.csv')
const outPath = path.join(root, 'public', 'data', 'activos-catalog.json')

function parseCsvLine(line) {
  const cols = []
  let cur = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') {
      inQ = !inQ
      continue
    }
    if (c === ',' && !inQ) {
      cols.push(cur)
      cur = ''
      continue
    }
    cur += c
  }
  cols.push(cur)
  return cols
}

const indices = [
  { symbol: '^GSPC', name: 'S&P 500', type: 'indice', notes: 'Índice principal' },
  { symbol: '^SPX', name: 'S&P 500 (SPX)', type: 'indice', notes: 'Misma cesta que ^GSPC' },
  { symbol: 'SPX', name: 'S&P 500 Index', type: 'indice' },
  { symbol: '^SP500TR', name: 'S&P 500 Total Return', type: 'indice' },
  { symbol: '^OEX', name: 'S&P 100', type: 'indice' },
  { symbol: '^MID', name: 'S&P MidCap 400', type: 'indice' },
  { symbol: '^SML', name: 'S&P SmallCap 600', type: 'indice' },
  { symbol: '^SP600', name: 'S&P SmallCap 600', type: 'indice' },
  { symbol: '^SP400', name: 'S&P MidCap 400', type: 'indice' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', type: 'etf', notes: 'ETF S&P 500' },
  { symbol: 'VOO', name: 'Vanguard S&P 500 ETF', type: 'etf', notes: 'ETF S&P 500' },
  { symbol: 'IVV', name: 'iShares Core S&P 500 ETF', type: 'etf', notes: 'ETF S&P 500' },
  { symbol: 'SPLG', name: 'SPDR Portfolio S&P 500 ETF', type: 'etf' },
  { symbol: 'CSPX.L', name: 'iShares Core S&P 500 UCITS ETF', type: 'etf', notes: 'UCITS S&P 500' },
  { symbol: 'VUSA.L', name: 'Vanguard S&P 500 UCITS ETF', type: 'etf', notes: 'UCITS S&P 500' },
  { symbol: 'SXR8.DE', name: 'iShares Core S&P 500 UCITS (EUR)', type: 'etf' },
  { symbol: 'SPYW.DE', name: 'SPDR S&P 500 UCITS ETF', type: 'etf' },
  { symbol: '^IXIC', name: 'NASDAQ Composite', type: 'indice' },
  { symbol: '^NDX', name: 'NASDAQ-100', type: 'indice' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', type: 'etf' },
  { symbol: '^DJI', name: 'Dow Jones Industrial Average', type: 'indice' },
  { symbol: '^STOXX50E', name: 'EURO STOXX 50', type: 'indice' },
  { symbol: '^IBEX', name: 'IBEX 35', type: 'indice' },
  { symbol: '^FTSE', name: 'FTSE 100', type: 'indice' },
  { symbol: '^N225', name: 'Nikkei 225', type: 'indice' },
]

const crypto = [
  { symbol: 'BTC', name: 'Bitcoin', type: 'crypto' },
  { symbol: 'ETH', name: 'Ethereum', type: 'crypto' },
  { symbol: 'SOL', name: 'Solana', type: 'crypto' },
  { symbol: 'ADA', name: 'Cardano', type: 'crypto' },
  { symbol: 'XRP', name: 'XRP', type: 'crypto' },
  { symbol: 'BNB', name: 'BNB', type: 'crypto' },
  { symbol: 'DOGE', name: 'Dogecoin', type: 'crypto' },
  { symbol: 'AVAX', name: 'Avalanche', type: 'crypto' },
  { symbol: 'DOT', name: 'Polkadot', type: 'crypto' },
  { symbol: 'LINK', name: 'Chainlink', type: 'crypto' },
]

const divisas = [
  { symbol: 'EUR', name: 'Euro', type: 'divisa' },
  { symbol: 'USD', name: 'Dólar estadounidense', type: 'divisa' },
  { symbol: 'GBP', name: 'Libra esterlina', type: 'divisa' },
  { symbol: 'CHF', name: 'Franco suizo', type: 'divisa' },
  { symbol: 'JPY', name: 'Yen japonés', type: 'divisa' },
  { symbol: 'CAD', name: 'Dólar canadiense', type: 'divisa' },
  { symbol: 'AUD', name: 'Dólar australiano', type: 'divisa' },
  { symbol: 'MXN', name: 'Peso mexicano', type: 'divisa' },
  { symbol: 'CNY', name: 'Yuan chino', type: 'divisa' },
]

const bonos = [
  { symbol: 'BND', name: 'Vanguard Total Bond Market ETF', type: 'bono' },
  { symbol: 'AGG', name: 'iShares Core U.S. Aggregate Bond ETF', type: 'bono' },
  { symbol: 'TLT', name: 'iShares 20+ Year Treasury Bond ETF', type: 'bono' },
  { symbol: 'IEF', name: 'iShares 7-10 Year Treasury Bond ETF', type: 'bono' },
  { symbol: 'LQD', name: 'iShares iBoxx $ Investment Grade Corporate Bond ETF', type: 'bono' },
  { symbol: 'HYG', name: 'iShares iBoxx $ High Yield Corporate Bond ETF', type: 'bono' },
  { symbol: 'GOVT', name: 'iShares U.S. Treasury Bond ETF', type: 'bono' },
  { symbol: 'VGIT', name: 'Vanguard Intermediate-Term Treasury ETF', type: 'bono' },
]

const extraAcciones = [
  { symbol: 'NVDA', name: 'NVIDIA Corporation', type: 'accion' },
  { symbol: 'TSLA', name: 'Tesla, Inc.', type: 'accion' },
  { symbol: 'META', name: 'Meta Platforms, Inc.', type: 'accion' },
  { symbol: 'NFLX', name: 'Netflix, Inc.', type: 'accion' },
  { symbol: 'CRM', name: 'Salesforce, Inc.', type: 'accion' },
  { symbol: 'ORCL', name: 'Oracle Corporation', type: 'accion' },
  { symbol: 'SAP', name: 'SAP SE', type: 'accion' },
  { symbol: 'SAN.MC', name: 'Banco Santander', type: 'accion' },
  { symbol: 'BBVA.MC', name: 'BBVA', type: 'accion' },
  { symbol: 'ITX.MC', name: 'Inditex', type: 'accion' },
  { symbol: 'IBE.MC', name: 'Iberdrola', type: 'accion' },
  { symbol: 'TEF.MC', name: 'Telefónica', type: 'accion' },
  { symbol: 'REP.MC', name: 'Repsol', type: 'accion' },
]

const csv = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/)
const sp500 = csv.slice(1).map((line) => {
  const cols = parseCsvLine(line)
  return {
    symbol: cols[0],
    name: cols[1],
    type: 'accion',
    sector: cols[2] || undefined,
    source: 'sp500',
  }
})

const bySymbol = new Map()
for (const item of [
  ...indices,
  ...crypto,
  ...divisas,
  ...bonos,
  ...extraAcciones,
  ...sp500,
]) {
  const key = item.symbol.toUpperCase()
  if (!bySymbol.has(key)) bySymbol.set(key, item)
}

const catalog = [...bySymbol.values()].map((item, index) => ({
  id: `${item.type}-${item.symbol}-${index}`,
  ...item,
}))

fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, JSON.stringify(catalog))
console.log(`Wrote ${catalog.length} assets -> ${outPath}`)
