import type { JSX } from 'react'
import type { Categoria, MovimientoTipo } from '../types/movimientos'

export type CategoriaMeta = {
  id: Categoria
  label: string
  /** Valor exacto de la columna “Qué” en Sheets. */
  sheetQue: string
  icon: () => JSX.Element
}

type IconFn = () => JSX.Element

/** Unicode emoji: en iPhone/Mac se ven como Apple Color Emoji. */
function Emoji({ children }: { children: string }) {
  return (
    <span className="emoji-icon" aria-hidden="true">
      {children}
    </span>
  )
}

function emoji(char: string): IconFn {
  return () => <Emoji>{char}</Emoji>
}

/**
 * Emojis para filas y categorías.
 * En dispositivos Apple se renderizan con Apple Color Emoji.
 */
export const ICONS = {
  alimento: emoji('🍽️'),
  cafe: emoji('☕'),
  birra: emoji('🍺'),
  copa: emoji('🍷'),
  supermercado: emoji('🛒'),
  transporte: emoji('🚌'),
  moto: emoji('🏍️'),
  padel: emoji('🎾'),
  deporte: emoji('🏋️'),
  billete: emoji('💵'),
  ingresos: emoji('💵'),
  deudas: emoji('⏪'),
  venta_acciones: emoji('📉'),
  compra_acciones: emoji('📈'),
  regalo: emoji('🎁'),
  casa: emoji('🏠'),
  ocio: emoji('🎟️'),
  viajes: emoji('🧳'),
  avion: emoji('✈️'),
  suscripciones: emoji('🔁'),
  pizza: emoji('🍕'),
  gasolina: emoji('⛽'),
  coche: emoji('🚗'),
  taxi: emoji('🚕'),
  bus: emoji('🚌'),
  tren: emoji('🚆'),
  metro: emoji('🚇'),
  otro: emoji('📦'),
} as const satisfies Record<string, IconFn>

/** Categorías de la hoja (Qué). Mismas para gasto e ingreso. */
export const CATEGORIAS: Record<Categoria, CategoriaMeta> = {
  alimento: {
    id: 'alimento',
    label: 'Alimento',
    sheetQue: 'Alimento',
    icon: ICONS.alimento,
  },
  cafe: {
    id: 'cafe',
    label: 'Café / Tomar algo',
    sheetQue: 'Café / Tomar algo',
    icon: ICONS.cafe,
  },
  supermercado: {
    id: 'supermercado',
    label: 'Supermercado',
    sheetQue: 'Supermercado',
    icon: ICONS.supermercado,
  },
  transporte: {
    id: 'transporte',
    label: 'Transporte',
    sheetQue: 'Transporte',
    icon: ICONS.transporte,
  },
  moto: {
    id: 'moto',
    label: 'Moto',
    sheetQue: 'Moto',
    icon: ICONS.moto,
  },
  deporte: {
    id: 'deporte',
    label: 'Deporte',
    sheetQue: 'Deporte',
    icon: ICONS.deporte,
  },
  ingresos: {
    id: 'ingresos',
    label: 'Ingresos',
    sheetQue: 'Ingresos',
    icon: ICONS.billete,
  },
  venta_acciones: {
    id: 'venta_acciones',
    label: 'Venta Acciones',
    sheetQue: 'Venta Acciones',
    icon: ICONS.venta_acciones,
  },
  compra_acciones: {
    id: 'compra_acciones',
    label: 'Compra Acciones',
    sheetQue: 'Compra Acciones',
    icon: ICONS.compra_acciones,
  },
  regalo: {
    id: 'regalo',
    label: 'Regalo',
    sheetQue: 'Regalo',
    icon: ICONS.regalo,
  },
  casa: {
    id: 'casa',
    label: 'Casa',
    sheetQue: 'Casa',
    icon: ICONS.casa,
  },
  ocio: {
    id: 'ocio',
    label: 'Ocio',
    sheetQue: 'Ocio',
    icon: ICONS.ocio,
  },
  viajes: {
    id: 'viajes',
    label: 'Viajes',
    sheetQue: 'Viajes',
    icon: ICONS.viajes,
  },
  suscripciones: {
    id: 'suscripciones',
    label: 'Suscripciones',
    sheetQue: 'Suscripciones',
    icon: ICONS.suscripciones,
  },
  otro: {
    id: 'otro',
    label: 'Otro',
    sheetQue: 'Otro',
    icon: ICONS.otro,
  },
}

const ORDER: Categoria[] = [
  'alimento',
  'cafe',
  'supermercado',
  'transporte',
  'moto',
  'deporte',
  'ingresos',
  'venta_acciones',
  'compra_acciones',
  'regalo',
  'casa',
  'ocio',
  'viajes',
  'suscripciones',
  'otro',
]

const LEGACY: Record<string, Categoria> = {
  comida: 'alimento',
  bebida: 'cafe',
  vivienda: 'casa',
  salud: 'otro',
  otros: 'otro',
  salario: 'ingresos',
  freelance: 'ingresos',
}

type HintParts = {
  tipo?: MovimientoTipo
  categoria?: string
  merchant?: string
  description?: string
  subcategory?: string
  detail?: string
  categoryGroup?: string
}

function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

/**
 * Elige emoji según texto (detalle, descripción, qué, persona…)
 * y, si no hay pista, según la categoría.
 */
export function resolveMovimientoIcon(parts: HintParts): IconFn {
  const blob = norm(
    [
      parts.detail,
      parts.description,
      parts.subcategory,
      parts.merchant,
      parts.categoryGroup,
      parts.categoria,
    ]
      .filter(Boolean)
      .join(' '),
  )

  if (
    parts.tipo === 'deuda' ||
    blob.includes('deuda') ||
    blob.includes('windback') ||
    blob.includes('rewind')
  ) {
    return ICONS.deudas
  }
  if (blob.includes('padel')) return ICONS.padel
  if (
    blob.includes('birra') ||
    blob.includes('cerveza') ||
    blob.includes('beer') ||
    blob.includes('beers')
  ) {
    return ICONS.birra
  }
  if (
    blob.includes('copa') ||
    blob.includes('vino') ||
    blob.includes('cocktail') ||
    blob.includes('coctel')
  ) {
    return ICONS.copa
  }
  if (
    blob.includes('cafe') ||
    blob.includes('coffee') ||
    blob.includes('starbucks')
  ) {
    return ICONS.cafe
  }
  if (blob.includes('pizza')) return ICONS.pizza
  if (
    blob.includes('gasolina') ||
    blob.includes('combustible') ||
    blob.includes('diesel') ||
    blob.includes('gasoil') ||
    blob.includes('repost')
  ) {
    return ICONS.gasolina
  }
  if (
    blob.includes('parking') ||
    blob.includes('aparcam') ||
    blob.includes('estacionamiento')
  ) {
    return ICONS.coche
  }
  if (
    blob.includes('tren') ||
    blob.includes('ave') ||
    blob.includes('cercania') ||
    blob.includes('renfe') ||
    blob.includes('rail')
  ) {
    return ICONS.tren
  }
  if (
    blob.includes('metro') ||
    blob.includes('subway') ||
    blob.includes('cercanias')
  ) {
    return ICONS.metro
  }
  if (
    blob.includes('bus') ||
    blob.includes('autobus') ||
    blob.includes('emt') ||
    blob.includes('interbus') ||
    blob.includes('alsa')
  ) {
    return ICONS.bus
  }
  if (
    blob.includes('taxi') ||
    blob.includes('uber') ||
    blob.includes('cabify') ||
    blob.includes('bolt')
  ) {
    return ICONS.taxi
  }
  if (
    blob.includes('coche') ||
    blob.includes('carro') ||
    blob.includes('auto ') ||
    blob.includes('vehiculo') ||
    blob.includes('particular')
  ) {
    return ICONS.coche
  }
  if (blob.includes('moto')) return ICONS.moto
  if (
    blob.includes('transporte publico') ||
    blob.includes('transporte public')
  ) {
    return ICONS.bus
  }
  if (
    blob.includes('vuelo') ||
    blob.includes('avion') ||
    blob.includes('aerolinea') ||
    blob.includes('iberia') ||
    blob.includes('ryanair') ||
    blob.includes('vueling')
  ) {
    return ICONS.avion
  }
  if (blob.includes('viaje')) return ICONS.viajes
  if (
    blob.includes('suscrip') ||
    blob.includes('chatgpt') ||
    blob.includes('netflix') ||
    blob.includes('spotify') ||
    blob.includes('openai')
  ) {
    return ICONS.suscripciones
  }
  if (
    blob.includes('gym') ||
    blob.includes('gimnas') ||
    blob.includes('deporte') ||
    blob.includes('cuota')
  ) {
    return ICONS.deporte
  }
  if (
    blob.includes('regalo') ||
    blob.includes('cumple') ||
    blob.includes('navidad')
  ) {
    return ICONS.regalo
  }
  if (
    blob.includes('toogood') ||
    blob.includes('too good to go') ||
    blob.includes('tgtg')
  ) {
    return ICONS.alimento
  }
  if (
    blob.includes('super') ||
    blob.includes('compra') ||
    blob.includes('carrefour') ||
    blob.includes('ahorramas')
  ) {
    return ICONS.supermercado
  }
  if (
    parts.tipo === 'ingreso' ||
    blob.includes('salario') ||
    blob.includes('nomina') ||
    blob.includes('ingreso') ||
    blob.includes('billete')
  ) {
    return ICONS.billete
  }

  const meta = getCategoriaMeta(parts.tipo ?? 'gasto', parts.categoria ?? 'otro')
  return meta.icon
}

export function getCategoriaMeta(
  _tipo: MovimientoTipo,
  categoria: string,
): CategoriaMeta {
  const id = (LEGACY[categoria] ?? categoria) as Categoria
  return CATEGORIAS[id] ?? CATEGORIAS.otro
}

export function categoriasPara(_tipo: MovimientoTipo): CategoriaMeta[] {
  return ORDER.map((id) => CATEGORIAS[id])
}
