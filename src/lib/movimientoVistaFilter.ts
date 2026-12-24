import { QUE_LABELS } from '../data/sheetFieldOptions'
import { getCategoriaMeta } from '../data/categorias'
import {
  clasificarTipoMovimiento,
  efectoCajaMovimiento,
  type Categoria,
  type DeudaSentido,
  type MovimientoTipo,
} from '../types/movimientos'

export type TipoVistaFiltro = 'todos' | MovimientoTipo

export type VistaFiltro = {
  tipo: TipoVistaFiltro
  /** Valor de la columna Qué, o `todos`. */
  que: string
}

export const VISTA_FILTRO_TODOS: VistaFiltro = { tipo: 'todos', que: 'todos' }

export const TIPO_VISTA_OPCIONES: { id: TipoVistaFiltro; label: string }[] = [
  { id: 'todos', label: 'Todo' },
  { id: 'ingreso', label: 'Ingresos' },
  { id: 'gasto', label: 'Gastos' },
  { id: 'transferencia', label: 'Traspasos' },
  { id: 'deuda', label: 'Deudas' },
]

const QUE_PREFERRED = [
  'Compra Acciones',
  'Venta Acciones',
  ...QUE_LABELS.filter(
    (label) => label !== 'Compra Acciones' && label !== 'Venta Acciones',
  ),
  'Fiesta',
  'Transferencia',
]

export type VistaFilterable = {
  tipo: MovimientoTipo
  deudaSentido?: DeudaSentido
  categoria?: Categoria | string
  subcategory?: string
  transferFrom?: string
  transferTo?: string
  detail?: string
  description?: string
  categoryGroup?: string
}

function norm(value: string): string {
  return value.trim().toLowerCase()
}

export function queDeMovimiento(item: VistaFilterable): string {
  const fromSheet = item.subcategory?.trim()
  if (fromSheet) return fromSheet
  if (item.categoria) {
    return getCategoriaMeta(item.tipo, item.categoria).sheetQue
  }
  return ''
}

export function matchesVistaFiltro(
  item: VistaFilterable,
  filtro: VistaFiltro,
): boolean {
  if (filtro.tipo === 'deuda') {
    if (clasificarTipoMovimiento(item) !== 'deuda') return false
  } else if (filtro.tipo !== 'todos' && efectoCajaMovimiento(item) !== filtro.tipo) {
    return false
  }
  if (filtro.que !== 'todos') {
    if (norm(queDeMovimiento(item)) !== norm(filtro.que)) return false
  }
  return true
}

export function quesPresentes(items: VistaFilterable[]): string[] {
  const seen = new Map<string, string>()
  for (const item of items) {
    const que = queDeMovimiento(item)
    if (!que) continue
    const key = norm(que)
    if (!seen.has(key)) seen.set(key, que)
  }

  const preferred: string[] = []
  const used = new Set<string>()
  for (const label of QUE_PREFERRED) {
    const hit = seen.get(norm(label))
    if (!hit) continue
    preferred.push(hit)
    used.add(norm(hit))
  }

  const extras = [...seen.entries()]
    .filter(([key]) => !used.has(key))
    .map(([, label]) => label)
    .sort((a, b) => a.localeCompare(b, 'es'))

  return [...preferred, ...extras]
}

export function isVistaFiltroActivo(filtro: VistaFiltro): boolean {
  return filtro.tipo !== 'todos' || filtro.que !== 'todos'
}

export function etiquetaVistaFiltro(filtro: VistaFiltro): string {
  const parts: string[] = []
  if (filtro.tipo === 'ingreso') parts.push('ingresos')
  if (filtro.tipo === 'gasto') parts.push('gastos')
  if (filtro.tipo === 'transferencia') parts.push('traspasos')
  if (filtro.tipo === 'deuda') parts.push('deudas')
  if (filtro.que !== 'todos') parts.push(filtro.que)
  return parts.join(' · ')
}
