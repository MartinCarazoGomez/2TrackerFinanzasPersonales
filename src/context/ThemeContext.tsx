import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { APP_STORAGE_PREFIX } from '../lib/appName'

export const ACCENT_PRESETS = [
  { id: 'teal', label: 'Verde azulado', value: '#0d9488' },
  { id: 'blue', label: 'Azul', value: '#2563eb' },
  { id: 'emerald', label: 'Esmeralda', value: '#059669' },
  { id: 'amber', label: 'Ámbar', value: '#d97706' },
  { id: 'rose', label: 'Rosa', value: '#e11d48' },
  { id: 'slate', label: 'Pizarra', value: '#475569' },
] as const

const STORAGE_KEY = `${APP_STORAGE_PREFIX}-accent`

type ThemeContextValue = {
  accent: string
  setAccent: (hex: string) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function readStoredAccent(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && /^#[0-9a-fA-F]{6}$/.test(stored)) return stored
  } catch {
    /* ignore */
  }
  return ACCENT_PRESETS[0].value
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [accent, setAccentState] = useState(readStoredAccent)

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', accent)
    document.documentElement.style.setProperty(
      '--accent-soft',
      `${accent}22`,
    )
  }, [accent])

  const setAccent = useCallback((hex: string) => {
    setAccentState(hex)
    try {
      localStorage.setItem(STORAGE_KEY, hex)
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo(() => ({ accent, setAccent }), [accent, setAccent])

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
