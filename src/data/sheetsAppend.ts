import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { APP_STORAGE_PREFIX } from '../lib/appName'
import type { Categoria, Movimiento, MovimientoTipo } from '../types/movimientos'

const URL_KEY = `${APP_STORAGE_PREFIX}-sheets-append-url`
const TOKEN_KEY = `${APP_STORAGE_PREFIX}-sheets-append-token`

/** Valores exactos de “Qué” en la hoja. */
const QUE_BY_CATEGORIA: Record<Categoria, string> = {
  alimento: 'Alimento',
  cafe: 'Café / Tomar algo',
  supermercado: 'Supermercado',
  transporte: 'Transporte',
  moto: 'Moto',
  deporte: 'Deporte',
  ingresos: 'Ingresos',
  venta_acciones: 'Venta Acciones',
  compra_acciones: 'Compra Acciones',
  regalo: 'Regalo',
  casa: 'Casa',
  ocio: 'Ocio',
  viajes: 'Viajes',
  suscripciones: 'Suscripciones',
  otro: 'Otro',
}

export type SheetsAppendConfig = {
  url: string
  token: string
}

export function getSheetsAppendConfig(): SheetsAppendConfig {
  const url =
    (typeof localStorage !== 'undefined' && localStorage.getItem(URL_KEY)) ||
    SHEETS_CONFIG.appendWebAppUrl ||
    ''
  const token =
    (typeof localStorage !== 'undefined' && localStorage.getItem(TOKEN_KEY)) ||
    SHEETS_CONFIG.appendToken ||
    ''
  return { url: url.trim(), token: token.trim() }
}

export function setSheetsAppendConfig(cfg: Partial<SheetsAppendConfig>) {
  if (cfg.url !== undefined) {
    localStorage.setItem(URL_KEY, cfg.url.trim())
  }
  if (cfg.token !== undefined) {
    localStorage.setItem(TOKEN_KEY, cfg.token.trim())
  }
}

export function isSheetsAppendConfigured(): boolean {
  const { url, token } = getSheetsAppendConfig()
  return Boolean(url && token)
}

export type AppendFields = Record<string, string | number>

function toSheetDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!m) return iso
  return `${m[3]}/${m[2]}/${m[1]}`
}

/** Construye celdas con las cabeceras exactas de la hoja. */
export function movimientoToSheetFields(
  m: Pick<
    Movimiento,
    | 'tipo'
    | 'cantidad'
    | 'categoria'
    | 'fecha'
    | 'fechaDevengo'
    | 'nota'
    | 'merchant'
    | 'description'
    | 'currency'
    | 'paymentMethod'
    | 'transferFrom'
    | 'transferTo'
    | 'categoryGroup'
    | 'subcategory'
    | 'detail'
    | 'spreadOverTime'
    | 'startDate'
    | 'endDate'
    | 'daysRule'
    | 'originalAmount'
  >,
): AppendFields {
  const col = SHEETS_CONFIG.movimientos.columns
  const isIngreso = m.tipo === 'ingreso'
  const signed = isIngreso ? Math.abs(m.cantidad) : -Math.abs(m.cantidad)
  const original = m.originalAmount != null
    ? isIngreso
      ? Math.abs(m.originalAmount)
      : -Math.abs(m.originalAmount)
    : signed
  const que =
    m.subcategory ||
    QUE_BY_CATEGORIA[m.categoria] ||
    SHEETS_CONFIG.movimientos.fallbackCategory
  const persona = m.categoryGroup || 'Yo mismo'
  // Nota del modal → Detalle. Comercio solo si viene explícito.
  const merchant = m.merchant || ''
  const detail = m.detail || m.nota || ''
  const currency = (m.currency || 'EUR').toUpperCase()
  const fechaPago = toSheetDate(m.fecha)
  const fechaDevengo = toSheetDate(m.fechaDevengo || m.fecha)

  const daysRuleLabel =
    m.daysRule === 'all_days'
      ? 'Todos los días'
      : m.daysRule === 'weekdays_only'
        ? 'Solo laborables'
        : ''

  return {
    [col.datePaid]: fechaPago,
    [col.dateAccrual]: fechaDevengo,
    [col.originalAmount]: original,
    [col.amount]: signed,
    [col.currency]: currency,
    [col.merchant]: merchant,
    [col.description]: m.description || '',
    [col.category]: persona,
    [col.subcategory]: que,
    [col.detail]: detail,
    [col.paymentMethod]: m.paymentMethod || 'App',
    [col.transferFrom]: m.transferFrom || '',
    [col.transferTo]: m.transferTo || '',
    [col.spreadOverTime]: m.spreadOverTime ? 'Sí' : 'No',
    [col.startDate]:
      m.spreadOverTime && m.startDate ? toSheetDate(m.startDate) : '',
    [col.endDate]:
      m.spreadOverTime && m.endDate ? toSheetDate(m.endDate) : '',
    [col.daysRule]: m.spreadOverTime ? daysRuleLabel : '',
  }
}

export type AppendResult =
  | { ok: true }
  | { ok: false; error: string; skipped?: boolean }

/**
 * Añade una fila vía Apps Script web app.
 * Content-Type text/plain evita preflight CORS.
 */
export async function appendMovimientoToSheets(
  input: Parameters<typeof movimientoToSheetFields>[0] & {
    tipo: MovimientoTipo
  },
): Promise<AppendResult> {
  const { url, token } = getSheetsAppendConfig()
  if (!url || !token) {
    return {
      ok: false,
      skipped: true,
      error:
        'Falta configurar la URL y el token de Apps Script en Ajustes.',
    }
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        token,
        action: 'append',
        spreadsheetId: SHEETS_CONFIG.spreadsheetId,
        gid: SHEETS_CONFIG.movimientos.gid,
        fields: movimientoToSheetFields(input),
      }),
    })

    const text = await res.text()
    let parsed: { ok?: boolean; error?: string } | null = null
    try {
      parsed = JSON.parse(text) as { ok?: boolean; error?: string }
    } catch {
      /* Apps Script a veces devuelve HTML de login */
    }

    if (!res.ok || !parsed?.ok) {
      return {
        ok: false,
        error:
          parsed?.error ||
          `No se pudo escribir en Sheets (HTTP ${res.status}). Revisa la URL /exec y el acceso “Cualquier persona”.`,
      }
    }

    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Error de red al escribir en Sheets',
    }
  }
}

/** Comprueba que la web app responde (doGet). */
export async function pingSheetsAppend(): Promise<AppendResult> {
  const { url } = getSheetsAppendConfig()
  if (!url) {
    return { ok: false, skipped: true, error: 'Falta la URL de Apps Script.' }
  }
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'follow' })
    const text = await res.text()
    const parsed = JSON.parse(text) as { ok?: boolean }
    if (parsed?.ok) return { ok: true }
    return { ok: false, error: 'La URL responde pero no es el script esperado.' }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'No se pudo contactar el script',
    }
  }
}
