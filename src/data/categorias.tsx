import type { JSX } from 'react'
import type { Categoria, MovimientoTipo } from '../types/movimientos'

export type CategoriaMeta = {
  id: Categoria
  label: string
  /** Valor exacto de la columna “Qué” en Sheets. */
  sheetQue: string
  icon: () => JSX.Element
}

const iconProps = {
  viewBox: '0 0 24 24',
  width: 20,
  height: 20,
  'aria-hidden': true as const,
}

type IconFn = () => JSX.Element

function Icon({ d }: { d: string }) {
  return (
    <svg {...iconProps}>
      <path fill="currentColor" d={d} />
    </svg>
  )
}

/** Iconos contextuales y de categoría. */
export const ICONS = {
  // Cubiertos
  alimento: () => (
    <Icon d="M8 2v8.5A2.5 2.5 0 0 1 5.5 13V21H4v-8A2.5 2.5 0 0 1 1.5 10.5V2H3v7h1V2h2v7h1V2h1zm9 0c1.7 0 3 2.2 3 5s-1.3 5-3 5h-1v9h-1.5V2H17z" />
  ),
  // Taza de café
  cafe: () => (
    <Icon d="M3 5h13a1 1 0 0 1 1 1v6a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V6a1 1 0 0 1 1-1zm14 2h1a3 3 0 0 1 0 6h-1V7zM5 18h12v2H5v-2z" />
  ),
  // Birra
  birra: () => (
    <Icon d="M5 4h9l1 3h2a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-1.1A4.5 4.5 0 0 1 5.1 21H4V4h1zm1.5 2v13h.1A2.5 2.5 0 0 0 9 16.5V9h4.2l-.7-2H6.5zM16 9v7h1a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1h-1z" />
  ),
  // Copa
  copa: () => (
    <Icon d="M7 3h10l-1.2 8.2A4.8 4.8 0 0 1 11 16v3h3v2H8v-2h3v-3a4.8 4.8 0 0 1-4.8-4.8L5 3h2zm1.6 2-.8 5.5A2.8 2.8 0 0 0 11 13.2a2.8 2.8 0 0 0 3.2-2.7L13.4 5H8.6z" />
  ),
  // Carrito más limpio
  supermercado: () => (
    <Icon d="M2 3h2.2l.5 2H21l-1.8 8.2a2 2 0 0 1-2 1.6H8.1a2 2 0 0 1-2-1.5L4.3 4H2V3zm5.2 4 .9 4h8.8l1.1-4H7.2zM8 19.5A1.5 1.5 0 1 0 8 22a1.5 1.5 0 0 0 0-2.5zm9 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" />
  ),
  transporte: () => (
    <Icon d="M5 11V7c0-2.2 3.1-4 7-4s7 1.8 7 4v4c1.1 0 2 .9 2 2v3h-2.1a2.5 2.5 0 0 1-4.8 0h-2.2a2.5 2.5 0 0 1-4.8 0H5v-3c0-1.1.9-2 2-2zm2 0h10V7.2C16.8 6.4 14.7 5.5 12 5.5S7.2 6.4 7 7.2V11zm1.5 6.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm7 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
  ),
  moto: () => (
    <Icon d="M5.5 15a3.5 3.5 0 1 0 .1 7 3.5 3.5 0 0 0-.1-7zm0 2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm13 0a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm0 2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM11 7l2.2 4H17l2.2 3.5h-9L8.5 11H5V9h4.2L11 7z" />
  ),
  // Pala de pádel
  padel: () => (
    <Icon d="M14.2 2.4c2.8 1.1 5.3 3.8 5.9 7.1.5 2.8-.4 5.5-2.3 7.2l-1.3-1.3c1.3-1.2 2-3.2 1.6-5.2-.4-2.4-2.3-4.5-4.4-5.3L14.2 2.4zM4.8 9.5c.8-2.2 2.7-3.8 4.9-4.3L11 3.8C7.8 4.5 5.2 7 4.2 10.2c-.7 2.3-.2 4.7 1.2 6.5l1.4-1.4c-1-1.3-1.4-3.1-.9-4.8.3-1.1 1-2.1 1.9-2.7L4.8 9.5zm6.4 1.1 1.4 1.4-5.7 5.7c-.8.8-2.1.8-2.9 0l-.3-.3c-.8-.8-.8-2.1 0-2.9l7.5-3.9z" />
  ),
  // Pesas / gym
  deporte: () => (
    <Icon d="M2 10h2v4H2v-4zm3-2h2v8H5V8zm3 1h8v6H8V9zm9-1h2v8h-2V8zm3 2h2v4h-2v-4z" />
  ),
  // Billete
  billete: () => (
    <Icon d="M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm2 2v8h14V8H5zm7 1.5A2.5 2.5 0 1 1 12 14a2.5 2.5 0 0 1 0-5z" />
  ),
  ingresos: () => (
    <Icon d="M3 6h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm2 2v8h14V8H5zm7 1.5A2.5 2.5 0 1 1 12 14a2.5 2.5 0 0 1 0-5z" />
  ),
  // Rewind / windback (deudas)
  deudas: () => (
    <Icon d="M12 5V2L7 6.5 12 11V8c3.3 0 6 2.7 6 6a6 6 0 0 1-6 6 6 6 0 0 1-5.7-4H4.2A8 8 0 0 0 12 22a8 8 0 0 0 8-8c0-4.4-3.6-8-8-8z" />
  ),
  venta_acciones: () => (
    <Icon d="M4 18h16v2H4v-2zm2.5-3.5L10 11l3 3 6.5-7.5 1.5 1.3L13 17l-3-3-2.5 2.5-1-2z" />
  ),
  compra_acciones: () => (
    <Icon d="M4 18h16v2H4v-2zM5 14l4-5 3 3 5.5-6.5 1.5 1.3L12 15l-3-3-2.5 3H5z" />
  ),
  regalo: () => (
    <Icon d="M20 7h-2.2c.1-.3.2-.6.2-1a2.5 2.5 0 0 0-4.5-1.5A2.5 2.5 0 0 0 9 6c0 .4.1.7.2 1H7a1 1 0 0 0-1 1v2h14V8a1 1 0 0 0-1-1zm-9-1a1 1 0 1 1 0 2H9a1 1 0 0 1 0-2h2zm6 0a1 1 0 0 1 0 2h-2a1 1 0 0 1 0-2h2zM6 12v8h5v-8H6zm7 0v8h5v-8h-5z" />
  ),
  casa: () => (
    <Icon d="M12 3 3 10.5V21h6v-6h6v6h6V10.5L12 3zm0 2.4 7 5.4V19h-3v-6H8v6H5v-8.2l7-5.4z" />
  ),
  // Ticket / cine
  ocio: () => (
    <Icon d="M20 7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3a2 2 0 1 1 0 4v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3a2 2 0 1 1 0-4V7zm-2 1.2v1.3a3.5 3.5 0 0 0 0 5v1.3H6v-1.3a3.5 3.5 0 0 0 0-5V8.2h12z" />
  ),
  // Avión (vuelos / viajes)
  viajes: () => (
    <Icon d="M21 16v-2l-8-5V3.5A1.5 1.5 0 0 0 11.5 2 1.5 1.5 0 0 0 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
  ),
  avion: () => (
    <Icon d="M21 16v-2l-8-5V3.5A1.5 1.5 0 0 0 11.5 2 1.5 1.5 0 0 0 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
  ),
  // Suscripción: calendario + flechas
  suscripciones: () => (
    <Icon d="M7 2h2v2h6V2h2v2h2a1 1 0 0 1 1 1v5h-2V9H5v10h7v2H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2V2zm10.5 11 2.5 2.5L17.5 18l-1.4-1.4 1.1-1.1H14v-2h3.2l-1.1-1.1L17.5 13zm2.1 1.1.9.9-.9.9v-1.8z" />
  ),
  pizza: () => (
    <Icon d="M12 3c5.2 1.2 9 5.9 9 11.4 0 .5 0 1-.1 1.5L12 21 3.1 15.9c-.1-.5-.1-1-.1-1.5C3 8.9 6.8 4.2 12 3zm0 2.1C8.2 6 5.4 9.3 5.1 13.2L12 17.5l6.9-4.3C18.6 9.3 15.8 6 12 5.1zM9.5 12a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm4 2a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
  ),
  gasolina: () => (
    <Icon d="M6 3h8a1 1 0 0 1 1 1v15h2v-7.2l2.3-2.3V18a2 2 0 0 1-2 2h-3v1H5v-1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h2zm1 2v6h6V5H7zm0 8v6h6v-6H7z" />
  ),
  // Coche / taxi / uber
  coche: () => (
    <Icon d="M6 12V9.5C6 7.6 9 6 12 6s6 1.6 6 3.5V12h1.5l.5 2H19v4h-2v-1H7v1H5v-4H4l.5-2H6zm2 0h8V9.7c-.4-.5-2.1-1.2-4-1.2s-3.6.7-4 1.2V12zm1 3.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm6 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
  ),
  taxi: () => (
    <Icon d="M6 12V9.5C6 7.6 9 6 12 6s6 1.6 6 3.5V12h1.5l.5 2H19v4h-2v-1H7v1H5v-4H4l.5-2H6zm2 0h8V9.7c-.4-.5-2.1-1.2-4-1.2s-3.6.7-4 1.2V12zm1 3.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm6 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
  ),
  // Autobús
  bus: () => (
    <Icon d="M5 4c0-1.1 3.1-2 7-2s7 .9 7 2v11a2 2 0 0 1-2 2h-.5a2 2 0 1 1-3.5 0h-3A2 2 0 1 1 7.5 17H7a2 2 0 0 1-2-2V4zm2 1.1V10h10V5.1C16.3 4.7 14.3 4.3 12 4.3S7.7 4.7 7 5.1zM7 12v3h2.1a2 2 0 0 1 3.8 0h2.2a2 2 0 0 1 3.8 0H17v-3H7zm1.5 5.5a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6zm7 0a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6z" />
  ),
  // Tren
  tren: () => (
    <Icon d="M6 3h12a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3l1.5 2H16l-1-1.3H9L8 20H4.5L6 18a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zm1 2v5h10V5H7zm0 7v3c0 .6.4 1 1 1h8c.6 0 1-.4 1-1v-3H7zm2.5 5.2a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm5 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
  ),
  metro: () => (
    <Icon d="M6 3h12a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3l1.5 2H16l-1-1.3H9L8 20H4.5L6 18a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zm1 2v5h10V5H7zm0 7v3c0 .6.4 1 1 1h8c.6 0 1-.4 1-1v-3H7zm2.5 5.2a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm5 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" />
  ),
  otro: () => (
    <Icon d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
  ),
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
 * Elige icono según texto (detalle, descripción, qué, persona…)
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
    blob.includes('deuda') ||
    blob.includes('windback') ||
    blob.includes('rewind')
  ) {
    return ICONS.deudas
  }
  if (blob.includes('padel')) {
    return ICONS.padel
  }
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
  if (blob.includes('viaje')) {
    return ICONS.viajes
  }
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
