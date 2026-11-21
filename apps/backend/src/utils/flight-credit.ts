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

/** Returns only the line items that are the Flight, skipping empty entries. */
export function flightItems<T extends { variant_sku?: string | null }>(
  items: (T | null | undefined)[]
): T[] {
  return items.filter(
    (item): item is T => item != null && item.variant_sku === FLIGHT.sku
  )
}
