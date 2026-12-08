/** Línea descriptiva: Comercio · Persona/Situación · Qué · Detalle · Método. */
export function formatMovimientoCaption(parts: {
  merchant?: string
  categoryGroup?: string
  subcategory?: string
  detail?: string
  paymentMethod?: string
}): string {
  return [
    parts.merchant,
    parts.categoryGroup,
    parts.subcategory,
    parts.detail,
    parts.paymentMethod,
  ]
    .map((p) => p?.trim())
    .filter((p): p is string => Boolean(p))
    .join(' · ')
}
