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

/** Persona incluida en un gasto compartido (tú pagaste; te deben Bizum). */
export type PersonaGasto = {
  id: string
  nombre: string
  /** Si tú cubriste la parte de esta persona al pagar. */
  hasPagado: boolean
  /** Si ya te han enviado el Bizum. Solo aplica si hasPagado. */
  bizumRecibido: boolean
}

export type Movimiento = {
  id: string
  tipo: MovimientoTipo
  cantidad: number
  categoria: Categoria
  fecha: string // ISO YYYY-MM-DD
  nota?: string
  creadoEn: string // ISO datetime for stable chronological order
  personas?: PersonaGasto[]
  /** Origen del dato */
  source?: 'sheets' | 'local'
  merchant?: string
  paymentMethod?: string
  /** Fixed / Variable u otro valor de la columna Type */
  expenseKind?: string
}
