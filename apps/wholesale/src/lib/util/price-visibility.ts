import type { CompanyAccess } from "./company-status.ts"

export type PriceView =
  | { kind: "wholesale"; price: number }
  | { kind: "free" }
  | { kind: "on_request" }
  | { kind: "under_review" }
  | { kind: "inactive" }
  | { kind: "sign_in" }
  | { kind: "apply" }

type PricedVariant = {
  calculated_price?: {
    calculated_amount?: number | null
    original_amount?: number | null
    calculated_price?: {
      price_list_id?: string | null
    } | null
  } | null
}

const HIDDEN: Record<Exclude<CompanyAccess, "approved">, PriceView> = {
  anonymous: { kind: "sign_in" },
  no_company: { kind: "apply" },
  pending: { kind: "under_review" },
  rejected: { kind: "inactive" },
  suspended: { kind: "inactive" },
}

/**
 * Only an approved account sees a price. The base price is the retail price, so
 * a variant without its own wholesale price list entry (or a price differing
 * from original_amount) is on request, unless it costs nothing, like a sample.
 */
export function priceView(
  access: CompanyAccess,
  variant: PricedVariant
): PriceView {
  if (access !== "approved") return HIDDEN[access]

  const original = variant.calculated_price?.original_amount
  const price = variant.calculated_price?.calculated_amount
  const fromPriceList = Boolean(
    variant.calculated_price?.calculated_price?.price_list_id
  )

  if (price === 0) return { kind: "free" }

  return price != null &&
    (fromPriceList || (original != null && price !== original))
    ? { kind: "wholesale", price }
    : { kind: "on_request" }
}

/** True when an approved account may order the variant. */
export const isOrderable = (variant: PricedVariant): boolean =>
  priceView("approved", variant).kind !== "on_request"
