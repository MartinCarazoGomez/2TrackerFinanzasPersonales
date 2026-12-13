import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { APP_STORAGE_PREFIX } from '../lib/appName'
import type { Categoria, Movimiento, MovimientoTipo } from '../types/movimientos'
import { tipoOperacionSheetLabel } from '../types/movimientos'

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
  const isTransfer = m.tipo === 'transferencia'
  const isIngreso = m.tipo === 'ingreso'
  // Importe Original (D). Importe (EUR) (E) es fórmula (D + F Moneda).
  const originalBase =
    m.originalAmount != null ? m.originalAmount : m.cantidad
  const original = isTransfer
    ? Math.abs(originalBase)
    : isIngreso
      ? Math.abs(originalBase)
      : -Math.abs(originalBase)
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
    [col.tipoOperacion]: tipoOperacionSheetLabel(m.tipo),
    [col.originalAmount]: original,
    // No enviar col.amount («Importe (EUR)»): la hoja calcula E desde D+F.
    [col.currency]: currency,
    [col.merchant]: merchant,
    [col.description]: m.description || '',
    [col.category]: persona,
    [col.subcategory]: que,
    [col.detail]: detail,
    [col.paymentMethod]: m.paymentMethod || '',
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

function parseJsonSafe(text: string): {
  ok?: boolean
  error?: string
  reason?: string
  service?: string
  ping?: boolean
  sheetName?: string
  gotLength?: number
  wantLength?: number
} | null {
  try {
    return JSON.parse(text) as {
      ok?: boolean
      error?: string
      reason?: string
      service?: string
      ping?: boolean
      sheetName?: string
      gotLength?: number
      wantLength?: number
    }
  } catch {
    return null
  }
}

export type CheckStatus = 'ok' | 'error' | 'skipped'

export type SheetsPingCheck = {
  status: CheckStatus
  /** Mensaje corto: "URL correcta", "Token incorrecto", etc. */
  label: string
  detail?: string
}

export type SheetsPingResult = {
  ok: boolean
  url: SheetsPingCheck
  token: SheetsPingCheck
  sheet: SheetsPingCheck
}

/**
 * Verifica escritura Sheets:
 * 1) GET → URL del script
 * 2) POST ping + token
 * 3) El script abre el spreadsheet y encuentra la pestaña (permisos reales)
 */
export async function pingSheetsAppend(): Promise<SheetsPingResult> {
  const { url, token } = getSheetsAppendConfig()
  const skippedSheet = (): SheetsPingCheck => ({
    status: 'skipped',
    label: 'Hoja no comprobada',
    detail: 'Primero corrige URL y token.',
  })

  if (!url.trim()) {
    return {
      ok: false,
      url: {
        status: 'error',
        label: 'URL incorrecta',
        detail: 'Falta la URL de Apps Script.',
      },
      token: {
        status: 'skipped',
        label: 'Token no comprobado',
        detail: 'Primero corrige la URL.',
      },
      sheet: skippedSheet(),
    }
  }

  try {
    const getRes = await fetch(url, { method: 'GET', redirect: 'follow' })
    const getText = await getRes.text()
    const getParsed = parseJsonSafe(getText)
    const urlOk = Boolean(
      getRes.ok &&
        getParsed?.ok &&
        getParsed.service === 'tracker-finanzas-append',
    )
    if (!urlOk) {
      return {
        ok: false,
        url: {
          status: 'error',
          label: 'URL incorrecta',
          detail:
            'No apunta al script de la app. Revisa que termine en /exec y que la implementación esté activa.',
        },
        token: {
          status: 'skipped',
          label: 'Token no comprobado',
          detail: 'Primero corrige la URL.',
        },
        sheet: skippedSheet(),
      }
    }
  } catch (err) {
    return {
      ok: false,
      url: {
        status: 'error',
        label: 'URL incorrecta',
        detail:
          err instanceof Error
            ? `No se pudo contactar: ${err.message}`
            : 'No se pudo contactar la URL del script.',
      },
      token: {
        status: 'skipped',
        label: 'Token no comprobado',
        detail: 'Primero corrige la URL.',
      },
      sheet: skippedSheet(),
    }
  }

  const urlCheck: SheetsPingCheck = {
    status: 'ok',
    label: 'URL correcta',
  }

  if (!token.trim()) {
    return {
      ok: false,
      url: urlCheck,
      token: {
        status: 'error',
        label: 'Token incorrecto',
        detail: 'Falta el token.',
      },
      sheet: skippedSheet(),
    }
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        token,
        action: 'ping',
        spreadsheetId: SHEETS_CONFIG.spreadsheetId,
        gid: SHEETS_CONFIG.movimientos.gid,
      }),
    })
    const text = await res.text()
    const parsed = parseJsonSafe(text)

    if (parsed?.error === 'unauthorized') {
      const lengths =
        typeof parsed.gotLength === 'number' &&
        typeof parsed.wantLength === 'number'
          ? ` App envía ${parsed.gotLength} caracteres; el script desplegado espera ${parsed.wantLength}.`
          : ''
      const reason =
        parsed.reason === 'missing_token'
          ? 'La app no está enviando token.'
          : 'No coincide con el APPEND_TOKEN del script que está desplegado ahora mismo.'
      return {
        ok: false,
        url: urlCheck,
        token: {
          status: 'error',
          label: 'Token incorrecto',
          detail: `${reason}${lengths} Revisa la línea APPEND_TOKEN, guarda, y crea una nueva versión de la implementación (si no, sigue el token viejo).`,
        },
        sheet: skippedSheet(),
      }
    }

    if (!parsed) {
      return {
        ok: false,
        url: urlCheck,
        token: {
          status: 'error',
          label: 'Token no comprobado',
          detail:
            'El script no devolvió JSON. Suele ser acceso “Solo yo” en la web app: pon “Cualquier persona”.',
        },
        sheet: skippedSheet(),
      }
    }

    if (parsed.error) {
      const permission =
        /permiso|permission|openById|autoriza|access/i.test(parsed.error)
      return {
        ok: false,
        url: urlCheck,
        token: {
          status: 'ok',
          label: 'Token correcto',
        },
        sheet: {
          status: 'error',
          label: 'Hoja no accesible',
          detail: permission
            ? parsed.error
            : parsed.error || 'El script no pudo abrir la pestaña de entrada.',
        },
      }
    }

    if (!parsed.ok || parsed.service !== 'tracker-finanzas-append') {
      return {
        ok: false,
        url: urlCheck,
        token: {
          status: 'error',
          label: 'Token incorrecto',
          detail:
            'El script no aceptó el ping. Pega de nuevo sheets-append.gs y crea una nueva versión.',
        },
        sheet: skippedSheet(),
      }
    }

    const sheetName =
      typeof (parsed as { sheetName?: string }).sheetName === 'string'
        ? (parsed as { sheetName?: string }).sheetName
        : undefined

    return {
      ok: true,
      url: urlCheck,
      token: {
        status: 'ok',
        label: 'Token correcto',
      },
      sheet: {
        status: 'ok',
        label: 'Hoja accesible',
        detail: sheetName
          ? `Pestaña lista: ${sheetName}`
          : 'El script puede abrir el Excel de entrada.',
      },
    }
  } catch (err) {
    return {
      ok: false,
      url: urlCheck,
      token: {
        status: 'error',
        label: 'Token incorrecto',
        detail:
          err instanceof Error
            ? `Falló la prueba del token: ${err.message}`
            : 'Falló la prueba del token.',
      },
      sheet: skippedSheet(),
    }
  }
}
