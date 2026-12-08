import { SHEETS_CONFIG } from '../config/sheetsMapping'
import type { Categoria, Movimiento } from '../types/movimientos'

/** Valores típicos de la columna “Qué” (no Detalle / Persona). */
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
  'Otro',
] as const

const QUE_SET = new Set<string>(QUE_LABELS)

/**
 * Personas / situaciones habituales de la columna Excel.
 * Se mezclan con lo que haya en filas para no perder ninguna.
 */
export const PERSONA_LABELS = [
  'Yo mismo',
  'María',
  'Deudas',
  'Rodri + Alberto',
  'Singapur',
  'Personal',
  'Work',
] as const

const PERSONA_SET = new Set<string>(PERSONA_LABELS)

export type SheetFieldOptions = {
  personas: string[]
  ques: string[]
  /** Detalles vistos en la hoja, agrupados por “Qué”. */
  detailsByQue: Record<string, string[]>
  /** Cuentas / bancos para Transferencia De / Hasta. */
  bancos: string[]
  currencies: string[]
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set([...values].map((v) => v.trim()).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }),
  )
}

function addDetail(
  bag: Map<string, Set<string>>,
  que: string,
  detail: string,
) {
  const q = que.trim()
  const d = detail.trim()
  if (!q || !d) return
  let set = bag.get(q)
  if (!set) {
    set = new Set()
    bag.set(q, set)
  }
  set.add(d)
}

/**
 * Opciones vivas desde filas ya leídas de la hoja (y locales).
 * `bancosFromListas` debe venir de Listas!J2:J100 (ver fetchBancosFromListas).
 */
export function sheetFieldOptionsFromMovimientos(
  movimientos: Movimiento[],
  bancosFromListas: string[] = [],
): SheetFieldOptions {
  const personas: string[] = [...PERSONA_LABELS]
  const ques: string[] = [...QUE_LABELS]
  const currencies: string[] = ['EUR']
  const detailsBag = new Map<string, Set<string>>()

  for (const m of movimientos) {
    // Todas las Persona / Situación usadas en la hoja.
    if (m.categoryGroup?.trim()) personas.push(m.categoryGroup.trim())
    if (m.subcategory) ques.push(m.subcategory)
    if (m.currency) currencies.push(m.currency.toUpperCase())
    if (m.subcategory && m.detail) {
      addDetail(detailsBag, m.subcategory, m.detail)
    }
  }

  // Semilla desde categoryMap: Detalle → categoría interna → Qué con esa categoría.
  // Así Alimento ya ofrece Desayuno/Comida… aunque aún no haya filas.
  const map = SHEETS_CONFIG.movimientos.categoryMap as Record<string, string>
  for (const [label, cat] of Object.entries(map)) {
    if (QUE_SET.has(label)) continue
    if (PERSONA_SET.has(label)) continue
    // Si ya salió como persona en la hoja, no lo metas como Detalle.
    if (personas.some((p) => p.trim().toLowerCase() === label.trim().toLowerCase())) {
      continue
    }
    for (const que of QUE_LABELS) {
      if (map[que] === cat) addDetail(detailsBag, que, label)
    }
  }

  const detailsByQue: Record<string, string[]> = {}
  for (const [que, set] of detailsBag) {
    detailsByQue[que] = uniqueSorted(set)
  }

  // Orden de la pestaña Listas (no alfabético).
  const bancosSeen = new Set<string>()
  const bancos: string[] = []
  for (const bank of bancosFromListas) {
    const t = bank.trim()
    if (!t) continue
    const key = t.toLowerCase()
    if (bancosSeen.has(key)) continue
    bancosSeen.add(key)
    bancos.push(t)
  }

  return {
    personas: uniqueSorted(personas),
    ques: uniqueSorted(ques),
    detailsByQue,
    bancos,
    currencies: uniqueSorted(currencies),
  }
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
