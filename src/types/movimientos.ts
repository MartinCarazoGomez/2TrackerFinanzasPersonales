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
  /** Importe en EUR (columna Amount (EUR)). */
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
  /** Importe original en la divisa de pago. */
  originalAmount?: number
  /** Grupo de la hoja: Personal, Work, My Girlfriend… */
  categoryGroup?: string
  /** Subcategoría de la hoja: Housing, Groceries… */
  subcategory?: string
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
  currency?: string
  categoryGroup?: string
  subcategory?: string
  nota?: string
  fromSpread: boolean
}
