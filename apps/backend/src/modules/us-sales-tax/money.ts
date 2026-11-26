import { MathBN } from "@medusajs/framework/utils"
import type { BigNumberInput } from "@medusajs/framework/types"

/**
 * Converts a major-unit amount (dollars) to integer cents. The multiplication
 * is exact (BigNumber), and the only rounding happens at the end. Unusable
 * input becomes 0.
 */
export function toCents(amount: BigNumberInput | null | undefined): number {
  const cents = MathBN.mult(amount ?? 0, 100).toNumber()
  return Number.isFinite(cents) ? Math.round(cents) : 0
}

/** Line quantity as a positive integer, defaulting to 1. */
export function toQuantity(quantity: BigNumberInput | null | undefined): number {
  const value = MathBN.convert(quantity ?? 1).toNumber()
  return Number.isFinite(value) ? Math.max(1, Math.round(value)) : 1
}

/** Tax over amount as a percentage, rounded to 6 decimals. 0 when amount is 0. */
export function ratePercent(amountTax: number, amount: number): number {
  if (!(amount > 0) || !(amountTax > 0)) {
    return 0
  }
  return MathBN.div(amountTax, amount).times(100).decimalPlaces(6).toNumber()
}
