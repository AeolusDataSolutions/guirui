import type { CompanyAccess } from "./company-status.ts"

export type PriceView =
  | { kind: "msrp_only"; msrp: number; cta: "sign_in" }
  | { kind: "under_review" }
  | { kind: "inactive" }
  | { kind: "wholesale"; price: number; msrp: number }

export function priceView(
  access: CompanyAccess,
  variant: {
    calculated_price?: {
      calculated_amount?: number | null
      original_amount?: number | null
    } | null
  }
): PriceView {
  if (access === "pending") return { kind: "under_review" }
  if (access === "rejected" || access === "suspended")
    return { kind: "inactive" }

  const original = variant.calculated_price?.original_amount
  const price = variant.calculated_price?.calculated_amount

  if (
    access === "approved" &&
    original != null &&
    price != null &&
    price !== original
  ) {
    return { kind: "wholesale", price, msrp: original }
  }

  return { kind: "msrp_only", msrp: original ?? 0, cta: "sign_in" }
}
