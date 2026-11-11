/** Acepta "3,42" o "3.42". */
export function parseDecimal(raw: string): number {
  const cleaned = raw.trim().replace(/\s/g, '').replace(',', '.')
  const n = Number(cleaned)
  return n
}
