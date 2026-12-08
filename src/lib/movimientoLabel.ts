/** Detalle bajo el importe: descripción, pago, persona, qué y detalle. */
export function movimientoDetailLines(parts: {
  description?: string
  paymentMethod?: string
  categoryGroup?: string
  subcategory?: string
  detail?: string
}): string[] {
  return [
    parts.description,
    parts.paymentMethod,
    parts.categoryGroup,
    parts.subcategory,
    parts.detail,
  ]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
}
