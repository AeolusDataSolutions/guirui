import { shippingPolicy } from "@lib/policies"

type Thresholds = Record<string, number>

export type FreeShippingCart = {
  item_total?: number | string | null
  item_tax_total?: number | string | null
  currency_code?: string | null
}

export type FreeShippingProgress = {
  threshold: number
  basis: number
  reached: boolean
  remaining: number
  percentage: number
}

const toCents = (amount: number) => Math.round(amount * 100) / 100

/**
 * What counts toward free standard shipping: the products after discounts and
 * excluding tax. Medusa's item_total is after discounts and includes tax.
 * Mirrors the backend formula so the nudge and the shipping options agree.
 */
export function freeShippingBasis(cart: FreeShippingCart): number {
  const basis = Number(cart.item_total) - Number(cart.item_tax_total ?? 0)

  return Number.isFinite(basis) ? Math.max(0, toCents(basis)) : 0
}

/** Progress toward the threshold, or null when the currency has none. */
export function freeShippingProgress(
  cart: FreeShippingCart,
  thresholds: Thresholds = shippingPolicy.freeShippingThreshold
): FreeShippingProgress | null {
  const threshold = thresholds[(cart.currency_code ?? "").toLowerCase()]

  if (!Number.isFinite(threshold) || threshold <= 0) {
    return null
  }

  const basis = freeShippingBasis(cart)

  return {
    threshold,
    basis,
    reached: basis >= threshold,
    remaining: Math.max(0, toCents(threshold - basis)),
    percentage: Math.min(100, (basis / threshold) * 100),
  }
}
