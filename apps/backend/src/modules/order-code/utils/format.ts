export type OrderNumberSource = {
  display_id?: number | string | null
  order_code?: { code?: string | null } | null
}

/**
 * What a customer sees as the order number: the public code, or "#display_id"
 * for an order that has no code yet. Undefined when neither is known.
 */
export function formatOrderNumber(order: OrderNumberSource): string | undefined {
  const code = order.order_code?.code?.trim()
  if (code) return code
  const displayId = order.display_id
  if (displayId === null || displayId === undefined || displayId === "") return undefined
  return `#${displayId}`
}
