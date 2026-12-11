export type OrderNumberSource = {
  display_id?: number | string | null
  /** Linked record from Medusa order routes, or the bare code from the guest views. */
  order_code?: { code?: string | null } | string | null
}

/**
 * The order number a customer sees: the random public code (GR-7K3M9Q), or
 * "#<display_id>" for an order that has no code yet. The sequential display_id
 * leaks order volume, so it is only a fallback. Empty string when neither is known.
 */
export function formatOrderNumber(order: OrderNumberSource): string {
  const raw = order.order_code
  const code = (typeof raw === "string" ? raw : raw?.code)?.trim()
  if (code) return code

  const displayId = order.display_id
  if (displayId === null || displayId === undefined || displayId === "") return ""
  return `#${displayId}`
}

/** The bare public code (GR-7K3M9Q), or null when the order has none. */
export function readOrderCode(order: OrderNumberSource): string | null {
  const raw = order.order_code
  return (typeof raw === "string" ? raw : raw?.code)?.trim() || null
}
