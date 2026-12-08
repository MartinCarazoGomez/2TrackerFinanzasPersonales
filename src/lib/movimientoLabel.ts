/**
 * Comercio · descripción · persona · qué · detalle · método ·
 * transferencia · atrasado/adelantado · se prorratea / no se prorratea.
 */
export function formatMovimientoLine(parts: {
  merchant?: string
  description?: string
  paymentMethod?: string
  categoryGroup?: string
  subcategory?: string
  detail?: string
  transferFrom?: string
  transferTo?: string
  fechaPago?: string
  fechaDevengo?: string
  spreadOverTime?: boolean
}): string {
  const timing = timingLabel(parts.fechaPago, parts.fechaDevengo)
  const transfer = transferLabel(parts.transferFrom, parts.transferTo)
  return [
    parts.merchant,
    parts.description,
    parts.categoryGroup,
    parts.subcategory,
    parts.detail,
    parts.paymentMethod,
    transfer,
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

function transferLabel(from?: string, to?: string): string | null {
  const a = from?.trim()
  const b = to?.trim()
  if (a && b) return `${a} → ${b}`
  if (a) return `De ${a}`
  if (b) return `Hasta ${b}`
  return null
}
