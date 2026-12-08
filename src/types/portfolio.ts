export type ActivoTipo =
  | 'accion'
  | 'indice'
  | 'etf'
  | 'crypto'
  | 'divisa'
  | 'bono'
  | 'otro'

export type CatalogActivo = {
  id: string
  symbol: string
  name: string
  type: ActivoTipo
  sector?: string
  source?: string
  notes?: string
}

export type Holding = {
  id: string
  symbol: string
  name: string
  tipo: ActivoTipo
  /** Unidades, acciones, monedas, etc. */
  cantidad: number
  /** Precio medio de compra (opcional, en la divisa indicada). */
  precioMedio?: number
  /** Divisa original del activo (columna Divisa de la hoja). */
  moneda: string
  mercado?: string
  broker?: string
  nota?: string
  creadoEn: string
}

export const TIPO_LABELS: Record<ActivoTipo, string> = {
  accion: 'Acción',
  indice: 'Índice',
  etf: 'ETF',
  crypto: 'Cripto',
  divisa: 'Divisa',
  bono: 'Bono',
  otro: 'Private Markets',
}
