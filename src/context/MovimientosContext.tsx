import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { SHEETS_CONFIG } from '../config/sheetsMapping'
import {
  appendMovimientoToSheets,
  isSheetsAppendConfigured,
} from '../data/sheetsAppend'
import { fetchMovimientosFromSheets } from '../data/sheetsClient'
import { APP_STORAGE_PREFIX } from '../lib/appName'
import { buildDevengos } from '../lib/devengo'
import { compareMasRecientePrimero, horaFromDate } from '../lib/movimientoSort'
import type { Devengo, Movimiento, PersonaGasto } from '../types/movimientos'

const STORAGE_KEY = `${APP_STORAGE_PREFIX}-movimientos`
const PERSONAS_KEY = `${APP_STORAGE_PREFIX}-personas-overlay`
const CACHE_KEY = `${APP_STORAGE_PREFIX}-sheets-cache`

type NuevoMovimiento = Omit<Movimiento, 'id' | 'creadoEn' | 'personas'> & {
  personas?: PersonaGasto[]
}

type SyncStatus = 'idle' | 'loading' | 'ok' | 'error'

type WriteStatus = 'idle' | 'writing' | 'ok' | 'error' | 'local'

type MovimientosContextValue = {
  /** Caja: lo que pagaste (Date Paid). */
  movimientos: Movimiento[]
  /** Devengados: importe asignado por día (prorrateos incluidos). */
  devengos: Devengo[]
  syncStatus: SyncStatus
  syncError: string | null
  lastSyncedAt: number | null
  writeStatus: WriteStatus
  writeError: string | null
  refreshFromSheets: () => Promise<void>
  getMovimiento: (id: string) => Movimiento | undefined
  /** Guarda en la app y añade una fila en Google Sheets (si está configurado). */
  addMovimiento: (input: NuevoMovimiento) => Promise<boolean>
  /**
   * Envío excepcional: añade a Sheets los movimientos elegidos (p. ej. locales
   * que no llegaron). Devuelve cuántos OK / fallidos.
   */
  pushMovimientosToSheets: (
    ids: string[],
  ) => Promise<{ ok: number; failed: number; error?: string }>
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

type PersonasOverlay = Record<string, PersonaGasto[]>

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

function sortCronologico(items: Movimiento[]): Movimiento[] {
  return [...items].sort(compareMasRecientePrimero)
}

function applyPersonasOverlay(
  items: Movimiento[],
  overlay: PersonasOverlay,
): Movimiento[] {
  return items.map((m) => ({
    ...m,
    personas: overlay[m.id] ?? m.personas ?? [],
  }))
}

function mergeSheetsAndLocal(
  sheets: Movimiento[],
  previous: Movimiento[],
  overlay: PersonasOverlay,
): Movimiento[] {
  const localOnly = previous.filter((m) => m.source === 'local')
  const sheetIds = new Set(sheets.map((m) => m.id))
  const keptLocal = localOnly.filter((m) => !sheetIds.has(m.id))
  return sortCronologico(
    applyPersonasOverlay([...sheets, ...keptLocal], overlay),
  )
}

export function MovimientosProvider({ children }: { children: ReactNode }) {
  const overlayRef = useRef<PersonasOverlay>(loadJson(PERSONAS_KEY, {}))
  const [movimientos, setMovimientos] = useState<Movimiento[]>(() => {
    const cached = loadJson<Movimiento[]>(CACHE_KEY, [])
    const legacy = loadJson<Movimiento[]>(STORAGE_KEY, [])
    const base = cached.length > 0 ? cached : legacy
    return sortCronologico(applyPersonasOverlay(base, overlayRef.current))
  })
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [syncError, setSyncError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null)
  const [writeStatus, setWriteStatus] = useState<WriteStatus>('idle')
  const [writeError, setWriteError] = useState<string | null>(null)
  const syncingRef = useRef(false)

  const persistOverlay = useCallback((next: PersonasOverlay) => {
    overlayRef.current = next
    saveJson(PERSONAS_KEY, next)
  }, [])

  const refreshFromSheets = useCallback(async () => {
    if (syncingRef.current) return
    syncingRef.current = true
    setSyncStatus('loading')
    setSyncError(null)
    try {
      const sheets = await fetchMovimientosFromSheets()
      setMovimientos((prev) => {
        const next = mergeSheetsAndLocal(sheets, prev, overlayRef.current)
        saveJson(CACHE_KEY, next.filter((m) => m.source !== 'local'))
        return next
      })
      setLastSyncedAt(Date.now())
      setSyncStatus('ok')
    } catch (e) {
      setSyncStatus('error')
      setSyncError(e instanceof Error ? e.message : 'Error al sincronizar')
    } finally {
      syncingRef.current = false
    }
  }, [])

  // Abrir app / volver a primer plano (iPhone) / intervalo
  useEffect(() => {
    if (!SHEETS_CONFIG.refreshOnOpen) return

    const run = () => {
      void refreshFromSheets()
    }

    run()

    const onVisible = () => {
      if (document.visibilityState === 'visible') run()
    }
    const onPageShow = () => run()
    const onOnline = () => run()

    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('focus', onVisible)
    window.addEventListener('online', onOnline)

    const intervalMs = SHEETS_CONFIG.refreshIntervalMs
    const timer =
      intervalMs > 0 ? window.setInterval(run, intervalMs) : undefined

    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('focus', onVisible)
      window.removeEventListener('online', onOnline)
      if (timer) window.clearInterval(timer)
    }
  }, [refreshFromSheets])

  const getMovimiento = useCallback(
    (id: string) => movimientos.find((m) => m.id === id),
    [movimientos],
  )

  const addMovimiento = useCallback(
    async (input: NuevoMovimiento): Promise<boolean> => {
      const now = new Date()
      const nuevo: Movimiento = {
        ...input,
        source: 'local',
        personas: input.tipo === 'gasto' ? (input.personas ?? []) : undefined,
        id: crypto.randomUUID(),
        hora: input.hora ?? horaFromDate(now),
        creadoEn: now.toISOString(),
      }
      setMovimientos((prev) => sortCronologico([nuevo, ...prev]))
      setWriteStatus('writing')
      setWriteError(null)

      const result = await appendMovimientoToSheets(nuevo)
      if (!result.ok) {
        if (result.skipped) {
          // Sin Apps Script: se queda el apunte local (Sheets no recibe fila).
          setWriteStatus('local')
          setWriteError(
            'No hay Escritura Sheets en Ajustes. El apunte quedó solo en este dispositivo.',
          )
          return true
        }
        setWriteStatus('error')
        setWriteError(result.error)
        return false
      }

      setWriteStatus('ok')
      setWriteError(null)
      // Recarga primero; solo entonces quita el temporal (evita parpadeo vacío).
      await refreshFromSheets()
      setMovimientos((prev) => prev.filter((m) => m.id !== nuevo.id))
      return true
    },
    [refreshFromSheets],
  )

  const pushMovimientosToSheets = useCallback(
    async (ids: string[]) => {
      const uniqueIds = [...new Set(ids.filter(Boolean))]
      if (uniqueIds.length === 0) {
        return { ok: 0, failed: 0, error: 'No hay movimientos seleccionados.' }
      }
      if (!isSheetsAppendConfigured()) {
        setWriteStatus('local')
        setWriteError(
          'No hay Escritura Sheets en Ajustes. Configura URL y token.',
        )
        return {
          ok: 0,
          failed: uniqueIds.length,
          error: 'Falta configurar Escritura Sheets en Ajustes.',
        }
      }

      setWriteStatus('writing')
      setWriteError(null)

      let okCount = 0
      let failedCount = 0
      let lastError: string | undefined
      const pushed = new Set<string>()

      for (const id of uniqueIds) {
        const movimiento = movimientos.find((m) => m.id === id)
        if (!movimiento) {
          failedCount += 1
          lastError = 'Movimiento no encontrado.'
          continue
        }
        const result = await appendMovimientoToSheets(movimiento)
        if (result.ok) {
          okCount += 1
          pushed.add(id)
        } else {
          failedCount += 1
          lastError = result.error
        }
      }

      if (okCount > 0) {
        await refreshFromSheets()
        setMovimientos((prev) => prev.filter((m) => !pushed.has(m.id)))
      }

      if (failedCount > 0) {
        setWriteStatus('error')
        setWriteError(
          lastError ||
            `No se pudieron enviar ${failedCount} movimiento${failedCount === 1 ? '' : 's'}.`,
        )
      } else {
        setWriteStatus('ok')
        setWriteError(null)
      }

      return { ok: okCount, failed: failedCount, error: lastError }
    },
    [movimientos, refreshFromSheets],
  )

  const removeMovimiento = useCallback(
    (id: string) => {
      setMovimientos((prev) => prev.filter((m) => m.id !== id))
      const next = { ...overlayRef.current }
      delete next[id]
      persistOverlay(next)
    },
    [persistOverlay],
  )

  const addPersona = useCallback(
    (movimientoId: string, nombre: string) => {
      const trimmed = nombre.trim()
      if (!trimmed) return
      const persona: PersonaGasto = {
        id: crypto.randomUUID(),
        nombre: trimmed,
        hasPagado: false,
        bizumRecibido: false,
      }
      setMovimientos((prev) =>
        prev.map((m) =>
          m.id === movimientoId
            ? { ...m, personas: [...(m.personas ?? []), persona] }
            : m,
        ),
      )
      const list = [...(overlayRef.current[movimientoId] ?? []), persona]
      persistOverlay({ ...overlayRef.current, [movimientoId]: list })
    },
    [persistOverlay],
  )

  const removePersona = useCallback(
    (movimientoId: string, personaId: string) => {
      setMovimientos((prev) =>
        prev.map((m) =>
          m.id === movimientoId
            ? {
                ...m,
                personas: (m.personas ?? []).filter((p) => p.id !== personaId),
              }
            : m,
        ),
      )
      const list = (overlayRef.current[movimientoId] ?? []).filter(
        (p) => p.id !== personaId,
      )
      persistOverlay({ ...overlayRef.current, [movimientoId]: list })
    },
    [persistOverlay],
  )

  const updatePersona = useCallback(
    (
      movimientoId: string,
      personaId: string,
      patch: Partial<
        Pick<PersonaGasto, 'hasPagado' | 'bizumRecibido' | 'nombre'>
      >,
    ) => {
      const mapPersona = (p: PersonaGasto): PersonaGasto => {
        if (p.id !== personaId) return p
        const next = { ...p, ...patch }
        if (patch.hasPagado === false) next.bizumRecibido = false
        return next
      }

      setMovimientos((prev) =>
        prev.map((m) =>
          m.id === movimientoId
            ? { ...m, personas: (m.personas ?? []).map(mapPersona) }
            : m,
        ),
      )
      const list = (overlayRef.current[movimientoId] ?? []).map(mapPersona)
      // Si aún no había overlay, toma personas actuales del movimiento
      const base =
        list.length > 0
          ? list
          : (
              movimientos.find((m) => m.id === movimientoId)?.personas ?? []
            ).map(mapPersona)
      persistOverlay({ ...overlayRef.current, [movimientoId]: base })
    },
    [movimientos, persistOverlay],
  )

  const devengos = useMemo(() => buildDevengos(movimientos), [movimientos])

  const value = useMemo(
    () => ({
      movimientos,
      devengos,
      syncStatus,
      syncError,
      lastSyncedAt,
      writeStatus,
      writeError,
      refreshFromSheets,
      getMovimiento,
      addMovimiento,
      pushMovimientosToSheets,
      removeMovimiento,
      addPersona,
      removePersona,
      updatePersona,
    }),
    [
      movimientos,
      devengos,
      syncStatus,
      syncError,
      lastSyncedAt,
      writeStatus,
      writeError,
      refreshFromSheets,
      getMovimiento,
      addMovimiento,
      pushMovimientosToSheets,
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
