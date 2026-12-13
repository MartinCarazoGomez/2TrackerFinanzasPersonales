import { SHEETS_CONFIG } from '../config/sheetsMapping'
import type { ListasCatalog } from './sheetsClient'
import type { Categoria, Movimiento } from '../types/movimientos'

/** Fallback local si Listas no carga. */
export const QUE_LABELS = [
  'Alimento',
  'Café / Tomar algo',
  'Supermercado',
  'Transporte',
  'Moto',
  'Deporte',
  'Ingresos',
  'Venta Acciones',
  'Compra Acciones',
  'Regalo',
  'Casa',
  'Ocio',
  'Viajes',
  'Suscripciones',
  'Online',
  'Otro',
] as const

export const PERSONA_LABELS = [
  'Yo mismo',
  'María',
  'Deudas',
  'Rodri + Alberto',
  'Singapur',
  'Personal',
  'Work',
] as const

export type SheetFieldOptions = {
  personas: string[]
  ques: string[]
  /** Detalles por “Qué”, preferentemente de Listas I+J. */
  detailsByQue: Record<string, string[]>
  bancos: string[]
  currencies: string[]
  metodosPago: string[]
}

function norm(s: string): string {
  return s.trim().toLowerCase()
}

/** Une listas preservando el orden de `primary` y añadiendo extras al final. */
function mergePreserve(
  primary: string[],
  extras: Iterable<string>,
): string[] {
  const seen = new Set(primary.map((v) => norm(v)))
  const out = [...primary]
  for (const raw of extras) {
    const value = raw.trim()
    if (!value) continue
    const key = norm(value)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

function mergeDetails(
  primary: Record<string, string[]>,
  extras: Record<string, string[]>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [que, details] of Object.entries(primary)) {
    out[que] = [...details]
  }
  for (const [que, details] of Object.entries(extras)) {
    const existingKey =
      Object.keys(out).find((k) => norm(k) === norm(que)) ?? que
    out[existingKey] = mergePreserve(out[existingKey] ?? [], details)
  }
  return out
}

/**
 * Opciones del wizard: Listas es la fuente de verdad.
 * Se añaden valores sueltos vistos en movimientos por si faltan en Listas.
 */
export function sheetFieldOptionsFromListas(
  listas: ListasCatalog | null,
  movimientos: Movimiento[] = [],
): SheetFieldOptions {
  const personasExtra: string[] = []
  const quesExtra: string[] = []
  const currenciesExtra: string[] = []
  const metodosExtra: string[] = []
  const detailsExtra: Record<string, string[]> = {}

  for (const m of movimientos) {
    if (m.categoryGroup?.trim()) personasExtra.push(m.categoryGroup.trim())
    if (m.subcategory?.trim()) quesExtra.push(m.subcategory.trim())
    if (m.currency?.trim()) currenciesExtra.push(m.currency.trim().toUpperCase())
    if (m.paymentMethod?.trim()) metodosExtra.push(m.paymentMethod.trim())
    if (m.subcategory?.trim() && m.detail?.trim()) {
      const q = m.subcategory.trim()
      detailsExtra[q] = mergePreserve(detailsExtra[q] ?? [], [m.detail.trim()])
    }
  }

  const personas = mergePreserve(
    listas?.personas?.length ? listas.personas : [...PERSONA_LABELS],
    personasExtra,
  )
  const ques = mergePreserve(
    listas?.ques?.length ? listas.ques : [...QUE_LABELS],
    quesExtra,
  )
  const currencies = mergePreserve(
    listas?.monedas?.length ? listas.monedas : ['EUR'],
    ['EUR', ...currenciesExtra],
  )
  const metodosPago = mergePreserve(
    listas?.metodosPago ?? [],
    metodosExtra,
  )
  const bancos = listas?.bancos?.length ? [...listas.bancos] : []
  const detailsByQue = mergeDetails(
    listas?.detailsByQue ?? {},
    detailsExtra,
  )

  return {
    personas,
    ques,
    detailsByQue,
    bancos,
    currencies,
    metodosPago,
  }
}

/** @deprecated Usar sheetFieldOptionsFromListas */
export function sheetFieldOptionsFromMovimientos(
  movimientos: Movimiento[],
  bancosFromListas: string[] = [],
): SheetFieldOptions {
  return sheetFieldOptionsFromListas(
    {
      tiposOperacion: ['Ingreso', 'Gasto', 'Transferencia'],
      personas: [...PERSONA_LABELS],
      metodosPago: [],
      monedas: ['EUR'],
      ques: [...QUE_LABELS],
      detailsByQue: {},
      bancos: bancosFromListas,
      repartir: [],
      reglasDias: [],
      tipoCambios: { EUR: 1 },
    },
    movimientos,
  )
}

export function detailsForQue(
  options: SheetFieldOptions,
  que: string,
): string[] {
  const want = que.trim().toLowerCase()
  if (!want) return []
  const key = Object.keys(options.detailsByQue).find(
    (item) => item.trim().toLowerCase() === want,
  )
  return key ? options.detailsByQue[key] : []
}

export function categoriaFromQue(que: string): Categoria {
  const map = SHEETS_CONFIG.movimientos.categoryMap
  const direct = map[que as keyof typeof map]
  if (direct) return direct as Categoria
  const hit = Object.entries(map).find(
    ([k]) => k.trim().toLowerCase() === que.trim().toLowerCase(),
  )
  return (
    (hit?.[1] as Categoria) ||
    (SHEETS_CONFIG.movimientos.fallbackCategory as Categoria)
  )
}
