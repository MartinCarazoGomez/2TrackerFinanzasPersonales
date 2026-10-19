import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { APP_STORAGE_PREFIX } from '../lib/appName'
import type { Movimiento, PersonaGasto } from '../types/movimientos'

const STORAGE_KEY = `${APP_STORAGE_PREFIX}-movimientos`

type NuevoMovimiento = Omit<Movimiento, 'id' | 'creadoEn' | 'personas'> & {
  personas?: PersonaGasto[]
}

type MovimientosContextValue = {
  movimientos: Movimiento[]
  getMovimiento: (id: string) => Movimiento | undefined
  addMovimiento: (input: NuevoMovimiento) => void
  removeMovimiento: (id: string) => void
  addPersona: (movimientoId: string, nombre: string) => void
  removePersona: (movimientoId: string, personaId: string) => void
  updatePersona: (
    movimientoId: string,
    personaId: string,
    patch: Partial<Pick<PersonaGasto, 'hasPagado' | 'bizumRecibido' | 'nombre'>>,
  ) => void
}

const MovimientosContext = createContext<MovimientosContextValue | null>(null)

function loadMovimientos(): Movimiento[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Movimiento[]
    if (!Array.isArray(parsed)) return []
    return parsed.map((m) => ({
      ...m,
      personas: m.personas ?? [],
    }))
  } catch {
    return []
  }
}

function persist(movimientos: Movimiento[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(movimientos))
  } catch {
    /* ignore */
  }
}

function sortCronologico(items: Movimiento[]): Movimiento[] {
  return [...items].sort((a, b) => {
    const byFecha = b.fecha.localeCompare(a.fecha)
    if (byFecha !== 0) return byFecha
    return b.creadoEn.localeCompare(a.creadoEn)
  })
}

function patchList(
  prev: Movimiento[],
  id: string,
  updater: (m: Movimiento) => Movimiento,
): Movimiento[] {
  const next = prev.map((m) => (m.id === id ? updater(m) : m))
  persist(next)
  return next
}

export function MovimientosProvider({ children }: { children: ReactNode }) {
  const [movimientos, setMovimientos] = useState<Movimiento[]>(() =>
    sortCronologico(loadMovimientos()),
  )

  const getMovimiento = useCallback(
    (id: string) => movimientos.find((m) => m.id === id),
    [movimientos],
  )

  const addMovimiento = useCallback((input: NuevoMovimiento) => {
    const nuevo: Movimiento = {
      ...input,
      personas: input.tipo === 'gasto' ? (input.personas ?? []) : undefined,
      id: crypto.randomUUID(),
      creadoEn: new Date().toISOString(),
    }
    setMovimientos((prev) => {
      const next = sortCronologico([nuevo, ...prev])
      persist(next)
      return next
    })
  }, [])

  const removeMovimiento = useCallback((id: string) => {
    setMovimientos((prev) => {
      const next = prev.filter((m) => m.id !== id)
      persist(next)
      return next
    })
  }, [])

  const addPersona = useCallback((movimientoId: string, nombre: string) => {
    const trimmed = nombre.trim()
    if (!trimmed) return
    setMovimientos((prev) =>
      patchList(prev, movimientoId, (m) => ({
        ...m,
        personas: [
          ...(m.personas ?? []),
          {
            id: crypto.randomUUID(),
            nombre: trimmed,
            hasPagado: false,
            bizumRecibido: false,
          },
        ],
      })),
    )
  }, [])

  const removePersona = useCallback(
    (movimientoId: string, personaId: string) => {
      setMovimientos((prev) =>
        patchList(prev, movimientoId, (m) => ({
          ...m,
          personas: (m.personas ?? []).filter((p) => p.id !== personaId),
        })),
      )
    },
    [],
  )

  const updatePersona = useCallback(
    (
      movimientoId: string,
      personaId: string,
      patch: Partial<
        Pick<PersonaGasto, 'hasPagado' | 'bizumRecibido' | 'nombre'>
      >,
    ) => {
      setMovimientos((prev) =>
        patchList(prev, movimientoId, (m) => ({
          ...m,
          personas: (m.personas ?? []).map((p) => {
            if (p.id !== personaId) return p
            const next = { ...p, ...patch }
            // Si dejas de marcar "has pagado", el Bizum deja de aplicar
            if (patch.hasPagado === false) {
              next.bizumRecibido = false
            }
            return next
          }),
        })),
      )
    },
    [],
  )

  const value = useMemo(
    () => ({
      movimientos,
      getMovimiento,
      addMovimiento,
      removeMovimiento,
      addPersona,
      removePersona,
      updatePersona,
    }),
    [
      movimientos,
      getMovimiento,
      addMovimiento,
      removeMovimiento,
      addPersona,
      removePersona,
      updatePersona,
    ],
  )

  return (
    <MovimientosContext.Provider value={value}>
      {children}
    </MovimientosContext.Provider>
  )
}

export function useMovimientos() {
  const ctx = useContext(MovimientosContext)
  if (!ctx) {
    throw new Error('useMovimientos must be used within MovimientosProvider')
  }
  return ctx
}
