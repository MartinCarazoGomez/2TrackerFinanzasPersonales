export type MovimientoTipo = 'ingreso' | 'gasto' | 'transferencia'

/** Detecta transferencia por columnas De/Hasta o Qué/Detalle. */
export function isTransferenciaMovimiento(m: {
  tipo?: MovimientoTipo
  transferFrom?: string
  transferTo?: string
  subcategory?: string
  detail?: string
}): boolean {
  if (m.tipo === 'transferencia') return true
  if (m.transferFrom?.trim() || m.transferTo?.trim()) return true
  const que = m.subcategory?.trim().toLowerCase()
  const det = m.detail?.trim().toLowerCase()
  return que === 'transferencia' || det === 'transferencia'
}

/** Coincide con la columna “Qué” de la hoja (mismas para gasto e ingreso). */
export type Categoria =
  | 'alimento'
  | 'cafe'
  | 'supermercado'
  | 'transporte'
  | 'moto'
  | 'deporte'
  | 'ingresos'
  | 'venta_acciones'
  | 'compra_acciones'
  | 'regalo'
  | 'casa'
  | 'ocio'
  | 'viajes'
  | 'suscripciones'
  | 'otro'

/** @deprecated Alias: ya no hay categorías distintas por tipo. */
export type CategoriaGasto = Categoria
/** @deprecated Alias: ya no hay categorías distintas por tipo. */
export type CategoriaIngreso = Categoria

export type DaysRule = 'all_days' | 'weekdays_only'

export type PersonaGasto = {
  id: string
  nombre: string
  hasPagado: boolean
  bizumRecibido: boolean
}

/** Transacción tal como se pagó (caja). */
export type Movimiento = {
  id: string
  tipo: MovimientoTipo
  /** Importe en EUR (columna Amount (EUR)). */
  cantidad: number
  categoria: Categoria
  /** Fecha de pago (cash) — Fecha Pago. */
  fecha: string
  /** Fecha de asignación (devengo) — Fecha Devengo. */
  fechaDevengo?: string
  nota?: string
  creadoEn: string
  personas?: PersonaGasto[]
  source?: 'sheets' | 'local'
  merchant?: string
  /** Descripción en la hoja. */
  description?: string
  paymentMethod?: string
  /** Transferencia De (cuenta origen). */
  transferFrom?: string
  /** Transferencia Hasta (cuenta destino). */
  transferTo?: string
  currency?: string
  /** Importe original en la divisa de pago. */
  originalAmount?: number
  /** Persona / Situación en la hoja. */
  categoryGroup?: string
  /** Qué en la hoja. */
  subcategory?: string
  /** Detalle en la hoja. */
  detail?: string
  spreadOverTime?: boolean
  startDate?: string
  endDate?: string
  daysRule?: DaysRule
  expenseKind?: string
}

export type Devengo = {
  id: string
  parentId: string
  tipo: MovimientoTipo
  cantidad: number
  categoria: Categoria
  fecha: string
  merchant?: string
  description?: string
  currency?: string
  categoryGroup?: string
  subcategory?: string
  detail?: string
  paymentMethod?: string
  transferFrom?: string
  transferTo?: string
  nota?: string
  fechaPago?: string
  fechaDevengo?: string
  spreadOverTime?: boolean
  fromSpread: boolean
}
