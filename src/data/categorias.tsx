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

/** Categorías de la hoja (Qué). Mismas para gasto e ingreso. */
export const CATEGORIAS: Record<Categoria, CategoriaMeta> = {
  alimento: {
    id: 'alimento',
    label: 'Alimento',
    sheetQue: 'Alimento',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M11 2v9a3 3 0 0 1-3 3v8H6v-8a3 3 0 0 1-3-3V2h2v7h1V2h2v7h1V2h2zm7.5 0c1.4 0 2.5 2.5 2.5 5.5S19.9 13 18.5 13H17v9h-2V2h3.5z"
        />
      </svg>
    ),
  },
  cafe: {
    id: 'cafe',
    label: 'Café / Tomar algo',
    sheetQue: 'Café / Tomar algo',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M4 4h12a1 1 0 0 1 1 1v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V5a1 1 0 0 1 1-1zm13 2h1.5A2.5 2.5 0 0 1 21 8.5 2.5 2.5 0 0 1 18.5 11H17V6zM5 18h12v2H5v-2z"
        />
      </svg>
    ),
  },
  supermercado: {
    id: 'supermercado',
    label: 'Supermercado',
    sheetQue: 'Supermercado',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM3.2 4h2.1l.4 2H20l-1.6 7.2a2 2 0 0 1-2 1.6H8.2a2 2 0 0 1-2-1.5L4.2 4.5 3.2 4zm4.1 4 .8 3.7.1.3h7.9l1-4.5H7.3z"
        />
      </svg>
    ),
  },
  transporte: {
    id: 'transporte',
    label: 'Transporte',
    sheetQue: 'Transporte',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M5 11V7c0-2.2 3.1-4 7-4s7 1.8 7 4v4c1.1 0 2 .9 2 2v3h-2.1a2.5 2.5 0 0 1-4.8 0h-2.2a2.5 2.5 0 0 1-4.8 0H5v-3c0-1.1.9-2 2-2zm2 0h10V7.2C16.8 6.4 14.7 5.5 12 5.5S7.2 6.4 7 7.2V11zm1.5 6.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm7 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"
        />
      </svg>
    ),
  },
  moto: {
    id: 'moto',
    label: 'Moto',
    sheetQue: 'Moto',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M5.5 16a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm0 2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm13 0a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm0 2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 8l2 4h3l2.5 4H8.5L7 13H4v-2h4l1.2 2H12l-1-2h5.5L15 8h-3z"
        />
      </svg>
    ),
  },
  deporte: {
    id: 'deporte',
    label: 'Deporte',
    sheetQue: 'Deporte',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M4 9h3.5l1.2-3h6.6l1.2 3H20v2h-1.2l-1.5 8H6.7l-1.5-8H4V9zm5.2 0 0.8 2h3.9l0.8-2H9.2zM8.4 13l1 5h5.2l1-5H8.4z"
        />
      </svg>
    ),
  },
  ingresos: {
    id: 'ingresos',
    label: 'Ingresos',
    sheetQue: 'Ingresos',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M11 3h2v8.6l2.8-2.8 1.4 1.4L12 15.4 6.8 10.2l1.4-1.4L11 11.6V3zM5 18h14v2H5v-2z"
        />
      </svg>
    ),
  },
  venta_acciones: {
    id: 'venta_acciones',
    label: 'Venta Acciones',
    sheetQue: 'Venta Acciones',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M4 18h16v2H4v-2zm2.5-3.5L10 11l3 3 6.5-7.5 1.5 1.3L13 17l-3-3-2.5 2.5-1-2z"
        />
      </svg>
    ),
  },
  compra_acciones: {
    id: 'compra_acciones',
    label: 'Compra Acciones',
    sheetQue: 'Compra Acciones',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M4 18h16v2H4v-2zM5 14l4-5 3 3 5.5-6.5 1.5 1.3L12 15l-3-3-2.5 3H5z"
        />
      </svg>
    ),
  },
  regalo: {
    id: 'regalo',
    label: 'Regalo',
    sheetQue: 'Regalo',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M20 7h-2.2c.1-.3.2-.6.2-1a2.5 2.5 0 0 0-4.5-1.5A2.5 2.5 0 0 0 9 6c0 .4.1.7.2 1H7a1 1 0 0 0-1 1v2h14V8a1 1 0 0 0-1-1zm-9-1a1 1 0 1 1 0 2H9a1 1 0 0 1 0-2h2zm6 0a1 1 0 0 1 0 2h-2a1 1 0 0 1 0-2h2zM6 12v8h5v-8H6zm7 0v8h5v-8h-5z"
        />
      </svg>
    ),
  },
  casa: {
    id: 'casa',
    label: 'Casa',
    sheetQue: 'Casa',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M12 3 3 10.5V21h6v-6h6v6h6V10.5L12 3zm0 2.4 7 5.4V19h-3v-6H8v6H5v-8.2l7-5.4z"
        />
      </svg>
    ),
  },
  ocio: {
    id: 'ocio',
    label: 'Ocio',
    sheetQue: 'Ocio',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm1 2v8h14V8H5zm3 2h2v2H8v-2zm0 3h2v2H8v-2zm3-3h6v2h-6v-2zm0 3h4v2h-4v-2z"
        />
      </svg>
    ),
  },
  viajes: {
    id: 'viajes',
    label: 'Viajes',
    sheetQue: 'Viajes',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M21 14.5 14 12l7-6.5-1.2-.8L11.5 10H7L3.5 7.5 2.7 8.7 6.5 12l-3.8 3.3.8 1.2L7 14h4.5l8.3 5.3 1.2-.8z"
        />
      </svg>
    ),
  },
  suscripciones: {
    id: 'suscripciones',
    label: 'Suscripciones',
    sheetQue: 'Suscripciones',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M12 6V3L8 7l4 4V8c2.8 0 5 2.2 5 5a5 5 0 0 1-5 5 5 5 0 0 1-4.9-4H5.1A7 7 0 0 0 12 20a7 7 0 0 0 7-7c0-3.9-3.1-7-7-7z"
        />
      </svg>
    ),
  },
  otro: {
    id: 'otro',
    label: 'Otro',
    sheetQue: 'Otro',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"
        />
      </svg>
    ),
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

/** Compat: nombres antiguos → nuevos ids. */
const LEGACY: Record<string, Categoria> = {
  comida: 'alimento',
  bebida: 'cafe',
  vivienda: 'casa',
  salud: 'otro',
  otros: 'otro',
  salario: 'ingresos',
  freelance: 'ingresos',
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
