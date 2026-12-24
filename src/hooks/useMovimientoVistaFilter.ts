import { useCallback, useEffect, useMemo, useState } from 'react'
import { APP_STORAGE_PREFIX } from '../lib/appName'
import {
  isVistaFiltroActivo,
  matchesVistaFiltro,
  quesPresentes,
  VISTA_FILTRO_TODOS,
  type TipoVistaFiltro,
  type VistaFilterable,
  type VistaFiltro,
} from '../lib/movimientoVistaFilter'

const STORAGE_KEY = `${APP_STORAGE_PREFIX}-vista-filtro`

function isTipo(value: unknown): value is TipoVistaFiltro {
  return (
    value === 'todos' ||
    value === 'ingreso' ||
    value === 'gasto' ||
    value === 'transferencia' ||
    value === 'deuda'
  )
}

function readStored(): VistaFiltro {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return VISTA_FILTRO_TODOS
    const parsed = JSON.parse(raw) as Partial<VistaFiltro>
    return {
      tipo: isTipo(parsed.tipo) ? parsed.tipo : 'todos',
      que: typeof parsed.que === 'string' && parsed.que.trim()
        ? parsed.que
        : 'todos',
    }
  } catch {
    return VISTA_FILTRO_TODOS
  }
}

function saveStored(filtro: VistaFiltro) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtro))
  } catch {
    /* ignore */
  }
}

function queSigueDisponible(que: string, ques: string[]): boolean {
  const key = que.trim().toLowerCase()
  return ques.some((item) => item.trim().toLowerCase() === key)
}

export function useMovimientoVistaFilter<T extends VistaFilterable>(items: T[]) {
  const [filtro, setFiltro] = useState<VistaFiltro>(readStored)

  const porTipo = useMemo(() => {
    if (filtro.tipo === 'todos') return items
    return items.filter((item) =>
      matchesVistaFiltro(item, { tipo: filtro.tipo, que: 'todos' }),
    )
  }, [items, filtro.tipo])

  const ques = useMemo(() => quesPresentes(porTipo), [porTipo])

  const filtroEfectivo = useMemo((): VistaFiltro => {
    if (filtro.que === 'todos' || items.length === 0) return filtro
    if (queSigueDisponible(filtro.que, ques)) return filtro
    return { ...filtro, que: 'todos' }
  }, [filtro, items.length, ques])

  useEffect(() => {
    saveStored(filtroEfectivo)
  }, [filtroEfectivo])

  const filtered = useMemo(
    () => items.filter((item) => matchesVistaFiltro(item, filtroEfectivo)),
    [items, filtroEfectivo],
  )

  const setTipo = useCallback((tipo: TipoVistaFiltro) => {
    setFiltro({ tipo, que: 'todos' })
  }, [])

  const setQue = useCallback((que: string) => {
    setFiltro((prev) => ({ ...prev, que }))
  }, [])

  const reset = useCallback(() => {
    setFiltro(VISTA_FILTRO_TODOS)
  }, [])

  return {
    filtro: filtroEfectivo,
    filtered,
    ques,
    activo: isVistaFiltroActivo(filtroEfectivo),
    setTipo,
    setQue,
    reset,
  }
}
