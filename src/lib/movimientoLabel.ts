/**
 * Una sola línea: descripción · pago · persona · qué · detalle ·
 * atrasado/adelantado · se prorratea / no se prorratea.
 */
export function formatMovimientoLine(parts: {
  description?: string
  paymentMethod?: string
  categoryGroup?: string
  subcategory?: string
  detail?: string
  fechaPago?: string
  fechaDevengo?: string
  spreadOverTime?: boolean
}): string {
  const timing = timingLabel(parts.fechaPago, parts.fechaDevengo)
  return [
    parts.description,
    parts.paymentMethod,
    parts.categoryGroup,
    parts.subcategory,
    parts.detail,
    timing,
    parts.spreadOverTime ? 'se prorratea' : 'no se prorratea',
  ]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(' · ')
}

/** Pago anterior al devengo: adelantado. Pago posterior: atrasado. */
function timingLabel(fechaPago?: string, fechaDevengo?: string): string | null {
  if (!fechaPago || !fechaDevengo || fechaPago === fechaDevengo) return null
  return fechaPago < fechaDevengo ? 'adelantado' : 'atrasado'
}
