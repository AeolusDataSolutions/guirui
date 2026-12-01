import { TAX_CODES } from "./constants"

/** Stripe tax code for shipping charges. */
export const SHIPPING = TAX_CODES.SHIPPING

/** Stripe tax code for products without an explicit mapping. */
export const DEFAULT = TAX_CODES.DEFAULT

export type TaxCodeProduct = {
  handle?: string | null
  /** Reserved for future mappings. Rules use the handle today. */
  productType?: string | null
}

/**
 * Maps a product to its Stripe tax code by handle. These mappings need CPA
 * sign-off before go-live.
 */
export function taxCodeForProduct({ handle }: TaxCodeProduct): string {
  const normalized = (handle ?? "").trim().toLowerCase()

  if (
    /-(matcha|hojicha)(-1kg)?$/.test(normalized) ||
    normalized === "fanjingshan-flight"
  ) {
    return TAX_CODES.TEA
  }
  if (normalized === "ritual-starter") {
    return TAX_CODES.BUNDLE
  }
  if (
    normalized === "whisk-and-bowl-set" ||
    normalized === "ritual-preparation-set" ||
    normalized === "bamboo-whisk"
  ) {
    return TAX_CODES.GENERAL
  }
  return DEFAULT
}
