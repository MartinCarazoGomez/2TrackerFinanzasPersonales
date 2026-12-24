export type MovimientoTipo = 'ingreso' | 'gasto' | 'transferencia' | 'deuda'

/** Comprada = sale dinero (importe negativo). Recibida = entra (positivo). */
export type DeudaSentido = 'comprada' | 'recibida'

/** Efecto en caja: las deudas cuentan como gasto o ingreso según el sentido. */
export type EfectoCaja = 'ingreso' | 'gasto' | 'transferencia'

/** Valor de la columna «Tipo de operación» en Gastos Martin. */
export function tipoOperacionSheetLabel(tipo: MovimientoTipo): string {
  if (tipo === 'ingreso') return 'Ingreso'
  if (tipo === 'transferencia') return 'Transferencia'
  if (tipo === 'deuda') return 'Deuda'
  return 'Gasto'
}

export function tipoOperacionFromSheet(raw: string): MovimientoTipo | null {
  const t = raw.trim().toLowerCase()
  if (t === 'gasto') return 'gasto'
  if (t === 'ingreso') return 'ingreso'
  if (t === 'transferencia') return 'transferencia'
  if (t === 'deuda') return 'deuda'
  return null
}

type TransferHints = {
  tipo?: MovimientoTipo
  deudaSentido?: DeudaSentido
  transferFrom?: string
  transferTo?: string
  subcategory?: string
  detail?: string
  description?: string
  categoryGroup?: string
  /** Importe con signo (p. ej. de Sheets) si no hay De/Hasta. */
  amountSigned?: number
}

function looksLikeTransferencia(m: TransferHints): boolean {
  const que = (m.subcategory ?? '').trim().toLowerCase()
  const det = (m.detail ?? '').trim().toLowerCase()
  const desc = (m.description ?? '').trim().toLowerCase()
  return (
    que === 'transferencia' ||
    det === 'transferencia' ||
    desc.startsWith('transferencia')
  )
}

/**
 * De + Hasta (entre tus cuentas) → transferencia, no suma.
 * Solo Hasta (entra a una cuenta tuya) → ingreso.
 * Solo De (sale de una cuenta tuya) → gasto.
 * El resto respeta el tipo ya guardado o el signo del importe.
 */
export function clasificarTipoMovimiento(m: TransferHints): MovimientoTipo {
  const from = m.transferFrom?.trim() ?? ''
  const to = m.transferTo?.trim() ?? ''
  if (looksLikeTransferencia(m)) {
    if (from && to) return 'transferencia'
    if (from && !to) return 'gasto'
    if (!from && to) return 'ingreso'
    const desc = (m.description ?? '').trim().toLowerCase()
    if (/[→↔]|->|=>/.test(m.description ?? '')) return 'transferencia'
    if (desc.includes('transferencia desde')) return 'gasto'
    if (desc.includes('transferencia hasta')) return 'ingreso'
    return 'transferencia'
  }

  if (
    m.tipo === 'gasto' ||
    m.tipo === 'ingreso' ||
    m.tipo === 'transferencia' ||
    m.tipo === 'deuda'
  ) {
    return m.tipo
  }
  if ((m.categoryGroup ?? '').trim().toLowerCase() === 'deudas') return 'deuda'
  return (m.amountSigned ?? 0) < 0 ? 'gasto' : 'ingreso'
}

/** True solo para traspaso interno (no entra ni sale de tu bolsillo). */
export function isTransferenciaMovimiento(m: TransferHints): boolean {
  return clasificarTipoMovimiento(m) === 'transferencia'
}

export function deudaSentidoFromSigned(amountSigned: number): DeudaSentido {
  return amountSigned < 0 ? 'comprada' : 'recibida'
}

/**
 * Cómo mueve la caja: Deuda comprada = gasto, Deuda recibida = ingreso.
 * El resto respeta clasificarTipoMovimiento.
 */
export function efectoCajaMovimiento(m: TransferHints): EfectoCaja {
  const kind = clasificarTipoMovimiento(m)
  if (kind !== 'deuda') return kind
  if (m.deudaSentido === 'recibida') return 'ingreso'
  if (m.deudaSentido === 'comprada') return 'gasto'
  return (m.amountSigned ?? 0) < 0 ? 'gasto' : 'ingreso'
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
  /** Solo deudas: comprada (sale) o recibida (entra). */
  deudaSentido?: DeudaSentido
  /** Importe en EUR (columna Amount (EUR)). */
  cantidad: number
  categoria: Categoria
  /** Fecha de pago (cash) — Fecha Pago. */
  fecha: string
  /** Hora de registro en la hoja (Hora Registro), HH:MM:SS. */
  hora?: string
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
  deudaSentido?: DeudaSentido
  cantidad: number
  categoria: Categoria
  fecha: string
  /** Hora de registro del movimiento padre. */
  hora?: string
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
