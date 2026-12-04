/**
 * Retail free standard shipping: carts whose products come to the threshold
 * after discounts and before tax ship free. Medusa's `item_total` includes tax
 * and a shipping price rule can't be fed anything else, so the cart is judged
 * here and the result goes to the shipping option rules as a context attribute
 * (see workflows/hooks/set-shipping-options-context.ts).
 */

/** Free standard shipping thresholds, in major units. */
export const FREE_SHIPPING_THRESHOLD = { usd: 60, cad: 80 }

/** The shipping option context attribute the standard and free options match on. */
export const FREE_SHIPPING_ATTRIBUTE = "free_shipping"
export const FREE_SHIPPING_ELIGIBLE = "true"

/** The option shown in place of standard shipping once a cart is eligible. */
export const FREE_STANDARD_OPTION = {
  name: "Free Standard Shipping",
  type: {
    label: "Free standard",
    description: `Orders of $${FREE_SHIPPING_THRESHOLD.usd} USD / $${FREE_SHIPPING_THRESHOLD.cad} CAD or more, after discounts and before tax.`,
    code: "free-standard",
  },
} as const

type CartTotals = {
  currency_code?: string | null
  item_total?: unknown
  item_tax_total?: unknown
}

/** Products after discounts, without tax or shipping; never below zero. */
export const freeShippingBasis = ({
  item_total,
  item_tax_total,
}: Pick<CartTotals, "item_total" | "item_tax_total">): number => {
  const total = Number(item_total)
  const tax = Number(item_tax_total ?? 0)
  if (!Number.isFinite(total) || !Number.isFinite(tax)) {
    return 0
  }
  // Cents, so 60.30 - 0.30 can't land on 59.99999999999999 and miss the line.
  return Math.max(0, Math.round((total - tax) * 100) / 100)
}

export const isFreeShippingEligible = (cart: CartTotals): boolean => {
  const currency = cart.currency_code?.toLowerCase()
  if (!currency || !(currency in FREE_SHIPPING_THRESHOLD)) {
    return false
  }
  return (
    freeShippingBasis(cart) >=
    FREE_SHIPPING_THRESHOLD[currency as keyof typeof FREE_SHIPPING_THRESHOLD]
  )
}

/** The shipping options context for a retail cart: set only when it ships free. */
export const retailShippingContext = (
  cart: CartTotals | null | undefined,
): Record<string, string> | undefined =>
  cart && isFreeShippingEligible(cart)
    ? { [FREE_SHIPPING_ATTRIBUTE]: FREE_SHIPPING_ELIGIBLE }
    : undefined
