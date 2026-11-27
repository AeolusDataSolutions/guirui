import { createHash } from "crypto"
import { FLIGHT } from "../scripts/guirui-catalog"

/**
 * The single-use credit code earned by buying the Fanjingshan Flight.
 * Derived from the order id so a redelivered event always yields the same code.
 * Do not change the derivation: existing codes depend on it.
 */
export function flightCreditCode(orderId: string): string {
  const digest = createHash("sha256").update(orderId).digest("hex")
  return `FLIGHT-${digest.slice(0, 8).toUpperCase()}`
}

/**
 * The promotion created for a Flight credit. It carries no rules, so any
 * sales channel and any customer can redeem it, wholesale buyers included.
 * Currency still binds it to carts in the order's currency.
 */
export function buildFlightCreditPromotion(
  order: { id: string; email: string; currency_code: string },
  amount: number,
  code: string
) {
  return {
    code,
    type: "standard" as const,
    status: "active" as const,
    limit: 1,
    application_method: {
      type: "fixed" as const,
      target_type: "order" as const,
      allocation: "across" as const,
      value: amount,
      currency_code: order.currency_code,
    },
    metadata: { source: "flight-credit", order_id: order.id, email: order.email },
  }
}

/** Returns only the line items that are the Flight, skipping empty entries. */
export function flightItems<T extends { variant_sku?: string | null }>(
  items: (T | null | undefined)[]
): T[] {
  return items.filter(
    (item): item is T => item != null && item.variant_sku === FLIGHT.sku
  )
}
