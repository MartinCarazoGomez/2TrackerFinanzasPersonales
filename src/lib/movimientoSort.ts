type TimedItem = {
  fecha: string
  hora?: string
  creadoEn?: string
  id?: string
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** Hora local HH:MM:SS a partir de un ISO datetime. */
export function horaFromDate(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/**
 * Normaliza horas de Sheets: HH:MM:SS, H:MM, 8:39:59 PM,
 * o un datetime que termine en hora.
 */
export function parseSheetTime(raw: string): string | undefined {
  const t = raw.trim()
  if (!t) return undefined

  const ampm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])$/.exec(t)
  if (ampm) {
    let hh = Number(ampm[1])
    const mm = Number(ampm[2])
    const ss = Number(ampm[3] ?? '0')
    const pm = ampm[4].toLowerCase() === 'pm'
    if (hh === 12) hh = pm ? 12 : 0
    else if (pm) hh += 12
    if (hh > 23 || mm > 59 || ss > 59) return undefined
    return `${pad(hh)}:${pad(mm)}:${pad(ss)}`
  }

  const hms = /(?:^|\s|T)(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/.exec(t)
  if (!hms) return undefined
  const hh = Number(hms[1])
  const mm = Number(hms[2])
  const ss = Number(hms[3] ?? '0')
  if (hh > 23 || mm > 59 || ss > 59) return undefined
  return `${pad(hh)}:${pad(mm)}:${pad(ss)}`
}

function horaOrden(item: TimedItem): string {
  const parsed = item.hora ? parseSheetTime(item.hora) : undefined
  if (parsed) return parsed
  if (item.creadoEn) {
    const d = new Date(item.creadoEn)
    if (!Number.isNaN(d.getTime())) return horaFromDate(d)
  }
  return '00:00:00'
}

/** Fecha más reciente primero; el mismo día, hora más reciente arriba. */
export function compareMasRecientePrimero(a: TimedItem, b: TimedItem): number {
  const byFecha = b.fecha.localeCompare(a.fecha)
  if (byFecha !== 0) return byFecha
  const byHora = horaOrden(b).localeCompare(horaOrden(a))
  if (byHora !== 0) return byHora
  return (b.id ?? '').localeCompare(a.id ?? '')
}
