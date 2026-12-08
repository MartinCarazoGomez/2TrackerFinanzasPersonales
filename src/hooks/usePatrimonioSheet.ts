import { useCallback, useEffect, useRef, useState } from 'react'
import { SHEETS_CONFIG } from '../config/sheetsMapping'
import { fetchPatrimonioSheet } from '../data/patrimonioClient'
import { APP_STORAGE_PREFIX } from '../lib/appName'
import type { Step } from '../lib/patrimonioSeries'

const CACHE_KEY = `${APP_STORAGE_PREFIX}-patrimonio-market-v2`

type Cache = {
  steps: Step[]
  totalEur: number
  fetchedAt: number
}

export type PatrimonioSync = 'idle' | 'loading' | 'ok' | 'error'

function loadCache(): Cache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Cache
    if (!Array.isArray(parsed.steps)) return null
    return parsed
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

export function usePatrimonioSheet() {
  const [data, setData] = useState<Cache | null>(loadCache)
  const [status, setStatus] = useState<PatrimonioSync>('idle')
  const [error, setError] = useState<string | null>(null)
  const syncing = useRef(false)

  const refresh = useCallback(async () => {
    if (syncing.current) return
    syncing.current = true
    setStatus('loading')
    setError(null)
    try {
      const next = await fetchPatrimonioSheet()
      const cached: Cache = {
        steps: next.steps,
        totalEur: next.totalEur,
        fetchedAt: Date.now(),
      }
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
    steps: data && data.steps.length > 0 ? data.steps : null,
    totalEur: data?.totalEur ?? null,
    fetchedAt: data?.fetchedAt ?? null,
    status,
    error,
    refresh,
  }
}
