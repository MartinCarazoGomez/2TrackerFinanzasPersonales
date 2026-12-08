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
import { isCurrencyCode } from '../lib/currencies'
import { HIDDEN_MONEY, formatMoney } from '../lib/format'
import { convertAmount, getRates, ratesCover } from '../lib/fx'
import type { WeekStart } from '../lib/groupByPeriod'

const CURRENCY_KEY = `${APP_STORAGE_PREFIX}-display-currency`
const CENTS_KEY = `${APP_STORAGE_PREFIX}-show-cents`
const HIDE_KEY = `${APP_STORAGE_PREFIX}-hide-amounts`
const WEEK_KEY = `${APP_STORAGE_PREFIX}-week-start`

type PreferencesContextValue = {
  currency: string
  setCurrency: (code: string) => void
  showCents: boolean
  setShowCents: (value: boolean) => void
  hideAmounts: boolean
  setHideAmounts: (value: boolean) => void
  weekStartsOn: WeekStart
  setWeekStartsOn: (value: WeekStart) => void
  rates: Record<string, number>
  ratesBase: string
  /** El cambio de esta divisa ya ha respondido y sirve para convertir euros. */
  ratesReady: boolean
  /** Todavía no ha llegado el cambio de la divisa elegida. */
  ratesPending: boolean
  /** Importe que ya está en la divisa de preferencia. */
  formatDisplay: (amount: number) => string
  /** Importe guardado en euros. */
  formatEur: (amount: number) => string
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

function readCurrency(): string {
  try {
    const stored = localStorage.getItem(CURRENCY_KEY)?.toUpperCase()
    if (stored && isCurrencyCode(stored)) return stored
  } catch {
    /* ignore */
  }
  return 'EUR'
}

function readBool(key: string, fallback: boolean): boolean {
  try {
    const stored = localStorage.getItem(key)
    if (stored === '1') return true
    if (stored === '0') return false
  } catch {
    /* ignore */
  }
  return fallback
}

function readWeekStart(): WeekStart {
  try {
    return localStorage.getItem(WEEK_KEY) === 'sunday' ? 'sunday' : 'monday'
  } catch {
    return 'monday'
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState(readCurrency)
  const [showCents, setShowCentsState] = useState(() => readBool(CENTS_KEY, true))
  const [hideAmounts, setHideAmountsState] = useState(() => readBool(HIDE_KEY, false))
  const [weekStartsOn, setWeekStartsOnState] = useState<WeekStart>(readWeekStart)
  const [fx, setFx] = useState(() => {
    const initial = readCurrency()
    return {
      base: initial,
      rates: { [initial]: 1, EUR: 1 } as Record<string, number>,
    }
  })
  const [quotedCurrency, setQuotedCurrency] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = () => {
      void getRates(currency).then((next) => {
        if (cancelled || next.base !== currency) return
        setFx({ base: next.base, rates: next.rates })
        setQuotedCurrency(next.base)
      })
    }
    load()
    const id = window.setInterval(load, 60_000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [currency])

  const setCurrency = useCallback((code: string) => {
    const next = code.toUpperCase()
    if (!isCurrencyCode(next)) return
    setCurrencyState(next)
    write(CURRENCY_KEY, next)
  }, [])

  const setShowCents = useCallback((value: boolean) => {
    setShowCentsState(value)
    write(CENTS_KEY, value ? '1' : '0')
  }, [])

  const setHideAmounts = useCallback((value: boolean) => {
    setHideAmountsState(value)
    write(HIDE_KEY, value ? '1' : '0')
  }, [])

  const setWeekStartsOn = useCallback((value: WeekStart) => {
    setWeekStartsOnState(value)
    write(WEEK_KEY, value)
  }, [])

  const formatDisplay = useCallback(
    (amount: number) => {
      if (hideAmounts) return HIDDEN_MONEY
      return formatMoney(amount, { currency, cents: showCents })
    },
    [currency, hideAmounts, showCents],
  )

  const formatEur = useCallback(
    (amount: number) => {
      if (hideAmounts) return HIDDEN_MONEY
      const converted = convertAmount(amount, 'EUR', currency, fx.rates, fx.base)
      return formatMoney(converted, { currency, cents: showCents })
    },
    [currency, fx.base, fx.rates, hideAmounts, showCents],
  )

  const ratesPending = quotedCurrency !== currency
  const ratesReady = !ratesPending && ratesCover(currency, fx.rates, fx.base)

  const value = useMemo(
    () => ({
      currency,
      setCurrency,
      showCents,
      setShowCents,
      hideAmounts,
      setHideAmounts,
      weekStartsOn,
      setWeekStartsOn,
      rates: fx.rates,
      ratesBase: fx.base,
      ratesReady,
      ratesPending,
      formatDisplay,
      formatEur,
    }),
    [
      currency,
      formatDisplay,
      formatEur,
      fx.base,
      fx.rates,
      hideAmounts,
      ratesPending,
      ratesReady,
      setCurrency,
      setHideAmounts,
      setShowCents,
      setWeekStartsOn,
      showCents,
      weekStartsOn,
    ],
  )

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  )
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext)
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider')
  return ctx
}
