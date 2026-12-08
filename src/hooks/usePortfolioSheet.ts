import { useCallback, useEffect, useRef, useState } from 'react'
import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { fetchPortfolioHistory, type PortfolioEvent } from '../data/portfolioHistory'
import { fetchPortfolioSheet, type SheetHolding } from '../data/portfolioSheet'
import { APP_STORAGE_PREFIX } from '../lib/appName'

const CACHE_KEY = `${APP_STORAGE_PREFIX}-portfolio-sheet`

type Cache = {
  holdings: SheetHolding[]
  events: PortfolioEvent[]
  fetchedAt: number
}

export type PortfolioSync = 'idle' | 'loading' | 'ok' | 'error'

function loadCache(): Cache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Cache
    if (!Array.isArray(parsed.holdings)) return null
    return {
      holdings: parsed.holdings,
      events: Array.isArray(parsed.events) ? parsed.events : [],
      fetchedAt: parsed.fetchedAt,
    }
  } catch {
    return null
  }
}

function saveCache(value: Cache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

export function usePortfolioSheet() {
  const [data, setData] = useState<Cache | null>(loadCache)
  const [status, setStatus] = useState<PortfolioSync>('idle')
  const [error, setError] = useState<string | null>(null)
  const syncing = useRef(false)

  const refresh = useCallback(async () => {
    if (syncing.current) return
    syncing.current = true
    setStatus('loading')
    setError(null)
    try {
      const [holdings, events] = await Promise.all([
        fetchPortfolioSheet(),
        fetchPortfolioHistory().catch(() => [] as PortfolioEvent[]),
      ])
      const cached: Cache = { holdings, events, fetchedAt: Date.now() }
      setData(cached)
      saveCache(cached)
      setStatus('ok')
    } catch (e) {
      setStatus('error')
      setError(e instanceof Error ? e.message : 'No se pudo leer la hoja')
    } finally {
      syncing.current = false
    }
  }, [])

  useEffect(() => {
    if (!SHEETS_CONFIG.refreshOnOpen) return
    const run = () => {
      void refresh()
    }
    run()
    const onVisible = () => {
      if (document.visibilityState === 'visible') run()
    }
    document.addEventListener('visibilitychange', onVisible)
    const intervalMs = SHEETS_CONFIG.refreshIntervalMs
    const timer = intervalMs > 0 ? window.setInterval(run, intervalMs) : undefined
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      if (timer) window.clearInterval(timer)
    }
  }, [refresh])

  return {
    holdings: data?.holdings ?? [],
    events: data?.events ?? [],
    fetchedAt: data?.fetchedAt ?? null,
    status,
    error,
    refresh,
  }
}
