export type MovimientoTipo = 'ingreso' | 'gasto'

export type CategoriaGasto =
  | 'comida'
  | 'bebida'
  | 'transporte'
  | 'vivienda'
  | 'ocio'
  | 'salud'
  | 'otros'

export type CategoriaIngreso = 'salario' | 'freelance' | 'regalo' | 'otros'

export type Categoria = CategoriaGasto | CategoriaIngreso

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
  cantidad: number
  categoria: Categoria
  /** Fecha de pago (cash). */
  fecha: string
  nota?: string
  creadoEn: string
  personas?: PersonaGasto[]
  source?: 'sheets' | 'local'
  merchant?: string
  paymentMethod?: string
  currency?: string
  /** Si se prorratea en el tiempo. */
  spreadOverTime?: boolean
  startDate?: string
  endDate?: string
  daysRule?: DaysRule
  expenseKind?: string
}

/**
 * Línea de gasto/ingreso DEVENGADO (asignado a un día concreto).
 * Los prorrateos generan una entrada por día elegible.
 */
export type Devengo = {
  id: string
  parentId: string
  tipo: MovimientoTipo
  cantidad: number
  categoria: Categoria
  /** Día al que se asigna el importe. */
  fecha: string
  merchant?: string
  currency?: string
  nota?: string
  /** true si viene de un prorrateo multi-día. */
  fromSpread: boolean
}
