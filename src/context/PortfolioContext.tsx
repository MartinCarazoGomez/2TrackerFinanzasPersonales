import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { APP_STORAGE_PREFIX } from '../lib/appName'
import type { ActivoTipo, Holding } from '../types/portfolio'

const STORAGE_KEY = `${APP_STORAGE_PREFIX}-portfolio`

type NuevoHolding = Omit<Holding, 'id' | 'creadoEn'>

type PortfolioContextValue = {
  holdings: Holding[]
  addHolding: (input: NuevoHolding) => void
  removeHolding: (id: string) => void
  updateHolding: (id: string, patch: Partial<NuevoHolding>) => void
}

const PortfolioContext = createContext<PortfolioContextValue | null>(null)

function loadHoldings(): Holding[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Holding[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persist(holdings: Holding[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings))
  } catch {
    /* ignore */
  }
}

export function PortfolioProvider({ children }: { children: ReactNode }) {
  const [holdings, setHoldings] = useState<Holding[]>(loadHoldings)

  const addHolding = useCallback((input: NuevoHolding) => {
    const nuevo: Holding = {
      ...input,
      id: crypto.randomUUID(),
      creadoEn: new Date().toISOString(),
    }
    setHoldings((prev) => {
      const next = [nuevo, ...prev]
      persist(next)
      return next
    })
  }, [])

  const removeHolding = useCallback((id: string) => {
    setHoldings((prev) => {
      const next = prev.filter((h) => h.id !== id)
      persist(next)
      return next
    })
  }, [])

  const updateHolding = useCallback(
    (id: string, patch: Partial<NuevoHolding>) => {
      setHoldings((prev) => {
        const next = prev.map((h) => (h.id === id ? { ...h, ...patch } : h))
        persist(next)
        return next
      })
    },
    [],
  )

  const value = useMemo(
    () => ({ holdings, addHolding, removeHolding, updateHolding }),
    [holdings, addHolding, removeHolding, updateHolding],
  )

  return (
    <PortfolioContext.Provider value={value}>
      {children}
    </PortfolioContext.Provider>
  )
}

export function usePortfolio() {
  const ctx = useContext(PortfolioContext)
  if (!ctx) throw new Error('usePortfolio must be used within PortfolioProvider')
  return ctx
}

export type { ActivoTipo }
