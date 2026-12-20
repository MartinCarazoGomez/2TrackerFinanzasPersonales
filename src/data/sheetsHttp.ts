/** Diagnóstico legible de respuestas Apps Script / Sheets. */

export type SheetsJson = {
  ok?: boolean
  error?: string
  reason?: string
  service?: string
  ping?: boolean
  sheetName?: string
  step?: string
  action?: string
  gid?: string | number
  spreadsheetId?: string
  lastRow?: number
  gotLength?: number
  wantLength?: number
}

export function parseSheetsJson(text: string): SheetsJson | null {
  try {
    return JSON.parse(text) as SheetsJson
  } catch {
    return null
  }
}

function snippet(text: string, max = 180): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return '(respuesta vacía)'
  return clean.length > max ? `${clean.slice(0, max)}…` : clean
}

function looksLikeHtml(text: string): boolean {
  const t = text.trim().slice(0, 80).toLowerCase()
  return t.startsWith('<!doctype') || t.startsWith('<html') || t.includes('<html')
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url.slice(0, 80)
  }
}

export function describeSheetsHttpFailure(opts: {
  step: string
  res?: Response
  text?: string
  parsed?: SheetsJson | null
  fallback?: string
}): string {
  const { step, res, text = '', parsed, fallback } = opts
  const bits: string[] = [`Paso: ${step}`]

  if (res) {
    bits.push(`HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''}`)
    if (res.url) bits.push(`destino ${hostOf(res.url)}`)
    const ctype = res.headers.get('content-type')
    if (ctype) bits.push(`tipo ${ctype.split(';')[0]}`)
  }

  if (parsed?.error) {
    bits.push(
      parsed.error === 'unauthorized'
        ? 'script: unauthorized (token)'
        : `script: ${parsed.error}`,
    )
  }
  if (parsed?.reason) bits.push(`motivo: ${parsed.reason}`)
  if (parsed?.step) bits.push(`script paso: ${parsed.step}`)
  if (parsed?.action) bits.push(`acción: ${parsed.action}`)
  if (parsed?.gid != null) bits.push(`gid ${parsed.gid}`)
  if (parsed?.sheetName) bits.push(`pestaña ${parsed.sheetName}`)
  if (
    typeof parsed?.gotLength === 'number' &&
    typeof parsed?.wantLength === 'number'
  ) {
    bits.push(
      `token app ${parsed.gotLength} caracteres / script ${parsed.wantLength}`,
    )
  }

  if (!parsed && text) {
    if (looksLikeHtml(text)) {
      bits.push(
        'la respuesta es HTML (login de Google o acceso “Solo yo”, no JSON del script)',
      )
    }
    bits.push(`cuerpo: ${snippet(text)}`)
  } else if (parsed && !parsed.error && fallback) {
    bits.push(fallback)
  } else if (!parsed && !text && fallback) {
    bits.push(fallback)
  }

  return bits.join(' · ')
}

export function describeNetworkError(step: string, err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err)
  return `Paso: ${step} · red/CORS: ${msg}`
}
