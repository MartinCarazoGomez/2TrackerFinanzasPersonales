import type { CatalogActivo } from '../types/portfolio'

let catalogPromise: Promise<CatalogActivo[]> | null = null

export function loadCatalog(): Promise<CatalogActivo[]> {
  if (!catalogPromise) {
    catalogPromise = fetch(`${import.meta.env.BASE_URL}data/activos-catalog.json`)
      .then((r) => {
        if (!r.ok) throw new Error('No se pudo cargar el catálogo')
        return r.json() as Promise<CatalogActivo[]>
      })
      .catch((err) => {
        catalogPromise = null
        throw err
      })
  }
  return catalogPromise
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

/** Prioriza índices/ETFs S&P cuando la búsqueda habla de SP500 / S&P. */
function boostSp500(query: string, item: CatalogActivo): number {
  const q = normalize(query)
  const wantsSp =
    q.includes('sp') ||
    q.includes('s&p') ||
    q.includes('s y p') ||
    q.includes('500') ||
    q.includes('spx') ||
    q.includes('spy')

  if (!wantsSp) return 0

  const haystack = normalize(`${item.symbol} ${item.name} ${item.notes ?? ''}`)
  if (
    haystack.includes('s&p 500') ||
    haystack.includes('sp 500') ||
    haystack.includes('spx') ||
    item.symbol.toUpperCase() === 'SPY' ||
    item.symbol.toUpperCase() === 'VOO' ||
    item.symbol.toUpperCase() === 'IVV' ||
    item.symbol.toUpperCase().includes('GSPC')
  ) {
    return 50
  }
  return 0
}

function score(query: string, item: CatalogActivo): number {
  const q = normalize(query)
  if (!q) return 0

  const symbol = normalize(item.symbol)
  const name = normalize(item.name)
  const notes = normalize(item.notes ?? '')
  let s = boostSp500(query, item)

  if (symbol === q) s += 100
  else if (symbol.startsWith(q)) s += 80
  else if (symbol.includes(q)) s += 50

  if (name === q) s += 90
  else if (name.startsWith(q)) s += 70
  else if (name.includes(q)) s += 40

  if (notes.includes(q)) s += 25

  // Tokens: "apple" matches "Apple Inc."
  const tokens = q.split(/\s+/).filter(Boolean)
  if (tokens.length > 1) {
    const allInName = tokens.every((t) => name.includes(t) || symbol.includes(t))
    if (allInName) s += 35
  }

  // Prefer indices/ETFs slightly when query is short ticker-like
  if ((item.type === 'indice' || item.type === 'etf') && symbol.includes(q)) {
    s += 5
  }

  return s
}

export function searchActivos(
  catalog: CatalogActivo[],
  query: string,
  limit = 25,
): CatalogActivo[] {
  const q = query.trim()
  if (!q) {
    // Destacar variantes S&P 500 al abrir el buscador vacío o casi vacío
    return catalog
      .filter(
        (a) =>
          a.type === 'indice' ||
          a.type === 'etf' ||
          a.source === 'sp500',
      )
      .filter((a) => {
        const t = `${a.symbol} ${a.name} ${a.notes ?? ''}`.toLowerCase()
        return (
          t.includes('s&p 500') ||
          t.includes('sp 500') ||
          ['^GSPC', '^SPX', 'SPY', 'VOO', 'IVV', 'SPLG'].includes(a.symbol)
        )
      })
      .slice(0, 12)
  }

  return catalog
    .map((item) => ({ item, s: score(q, item) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.item.name.localeCompare(b.item.name))
    .slice(0, limit)
    .map((x) => x.item)
}
