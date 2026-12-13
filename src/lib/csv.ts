/** Parseo CSV simple con comillas. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  const pushCell = () => {
    row.push(cell)
    cell = ''
  }
  const pushRow = () => {
    // Ignora filas totalmente vacías
    if (row.some((c) => c.trim() !== '')) rows.push(row)
    row = []
  }

  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    const next = src[i + 1]
    if (inQuotes) {
      if (c === '"' && next === '"') {
        cell += '"'
        i++
      } else if (c === '"') {
        inQuotes = false
      } else {
        cell += c
      }
      continue
    }
    if (c === '"') {
      inQuotes = true
      continue
    }
    if (c === ',') {
      pushCell()
      continue
    }
    if (c === '\n') {
      pushCell()
      pushRow()
      continue
    }
    if (c === '\r') continue
    cell += c
  }
  pushCell()
  pushRow()
  return rows
}

export function rowsToObjects(rows: string[][]): Record<string, string>[] {
  if (rows.length === 0) return []
  const headers = rows[0].map((h) => h.trim())
  return rows.slice(1).map((cols) => {
    const obj: Record<string, string> = {}
    headers.forEach((h, i) => {
      obj[h] = (cols[i] ?? '').trim()
    })
    return obj
  })
}

export function parseAmount(raw: string): number {
  const cleaned = raw
    .replace(/[€$£\s]/g, '')
    .replace(/\u2212/g, '-') // minus Unicode (−) → signo ASCII
    .replace(/\.(?=.*\.)/g, '') // miles con puntos: 1.700,00 → luego coma
    .replace(',', '.')
  // Si quedó estilo US "1,700.00" tras quitar €:
  const us = raw.replace(/[€$£\s]/g, '')
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(us)) {
    return Number(us.replace(/,/g, ''))
  }
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : NaN
}
