import type { JSX } from 'react'
import type { CategoriaGasto, CategoriaIngreso, MovimientoTipo } from '../types/movimientos'

export type CategoriaMeta = {
  id: string
  label: string
  icon: () => JSX.Element
}

const iconProps = {
  viewBox: '0 0 24 24',
  width: 20,
  height: 20,
  'aria-hidden': true as const,
}

export const CATEGORIAS_GASTO: Record<CategoriaGasto, CategoriaMeta> = {
  comida: {
    id: 'comida',
    label: 'Comida',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M8.5 3v8.5c0 1.4-1.1 2.5-2.5 2.5S3.5 12.9 3.5 11.5V8H5v3.5c0 .55.45 1 1 1s1-.45 1-1V3h1.5zM14 3c2.2 0 4 2.24 4 5v5h-1.5V8c0-1.66-.9-3-2-3h-.5v11H12.5V3H14zM8.5 16.5h7V21h-7v-4.5z"
        />
      </svg>
    ),
  },
  bebida: {
    id: 'bebida',
    label: 'Bebida',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M7 3h10l-1 3H8L7 3zm1.2 5h7.6L17 21H7L8.2 8zM11 11v6h2v-6h-2z"
        />
      </svg>
    ),
  },
  transporte: {
    id: 'transporte',
    label: 'Transporte',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M5 11V6.5C5 4.57 8.13 3 12 3s7 1.57 7 3.5V11c1.1 0 2 .9 2 2v4h-2.05a2.5 2.5 0 0 1-4.9 0h-2.1a2.5 2.5 0 0 1-4.9 0H5v-4c0-1.1.9-2 2-2zm2 0h10V6.5c-.2-.45-2.1-1.5-5-1.5S7.2 6.05 7 6.5V11zm1.5 6.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm7 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"
        />
      </svg>
    ),
  },
  vivienda: {
    id: 'vivienda',
    label: 'Vivienda',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M12 3 3 10.5V21h6v-6h6v6h6V10.5L12 3z"
        />
      </svg>
    ),
  },
  ocio: {
    id: 'ocio',
    label: 'Ocio',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M12 3a4 4 0 0 1 4 4c0 1.5-.8 2.8-2 3.5V12h4v2h-4.1c-.4 2.1-1.9 3.8-3.9 4.5V21H8v-2.5C5.1 17.6 3 14.6 3 11c0-4.4 4-8 9-8zm0 2c-3.3 0-6 2.7-6 6 0 2.4 1.5 4.5 3.6 5.4.5.2 1 .3 1.4.3.5 0 1-.1 1.4-.3.7-.3 1.3-.8 1.7-1.4H10v-2h4.9c.1-.4.1-.8.1-1.2V10.5c1.2-.7 2-2 2-3.5a2 2 0 0 0-2-2z"
        />
      </svg>
    ),
  },
  salud: {
    id: 'salud',
    label: 'Salud',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M10 3h4v5h5v4h-5v5h-4v-5H5V8h5V3z"
        />
      </svg>
    ),
  },
  otros: {
    id: 'otros',
    label: 'Otros',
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

export const CATEGORIAS_INGRESO: Record<CategoriaIngreso, CategoriaMeta> = {
  salario: {
    id: 'salario',
    label: 'Salario',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M4 6h16v3H4V6zm0 5h16v7H4v-7zm3 2v3h2v-3H7zm8.5-1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"
        />
      </svg>
    ),
  },
  freelance: {
    id: 'freelance',
    label: 'Freelance',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M4 5h7v2H4V5zm0 4h16v2H4V9zm0 4h16v2H4v-2zm0 4h10v2H4v-2zm13.5-1 2.5 2.5L22.5 16l-1.4-1.4-1.6 1.6-1.1-1.1L13.5 16z"
        />
      </svg>
    ),
  },
  regalo: {
    id: 'regalo',
    label: 'Regalo',
    icon: () => (
      <svg {...iconProps}>
        <path
          fill="currentColor"
          d="M12.5 3c1.4 0 2.5 1.1 2.5 2.5 0 .5-.1.9-.4 1.3H20v3h-1v9H5v-9H4V6.8h5.4c-.3-.4-.4-.8-.4-1.3C9 4.1 10.1 3 11.5 3c.6 0 1.1.2 1.5.6.4-.4.9-.6 1.5-.6zM11.5 4.5c-.6 0-1 .4-1 1s.4 1 1 1 1-.4 1-1-.4-1-1-1zm1 0c-.6 0-1 .4-1 1s.4 1 1 1 1-.4 1-1-.4-1-1-1zM6.5 9.8v2h5v-2h-5zm6 0v2h5v-2h-5zm-6 3.5V19h5v-5.7h-5zm6 0V19h5v-5.7h-5z"
        />
      </svg>
    ),
  },
  otros: {
    id: 'otros',
    label: 'Otros',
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

export function getCategoriaMeta(tipo: MovimientoTipo, categoria: string): CategoriaMeta {
  if (tipo === 'gasto') {
    return (
      CATEGORIAS_GASTO[categoria as CategoriaGasto] ?? CATEGORIAS_GASTO.otros
    )
  }
  return (
    CATEGORIAS_INGRESO[categoria as CategoriaIngreso] ?? CATEGORIAS_INGRESO.otros
  )
}

export function categoriasPara(tipo: MovimientoTipo): CategoriaMeta[] {
  return Object.values(tipo === 'gasto' ? CATEGORIAS_GASTO : CATEGORIAS_INGRESO)
}
