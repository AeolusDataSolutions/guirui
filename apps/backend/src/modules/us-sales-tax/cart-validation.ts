import { isUsCountry, toUsAddress } from "./address"

/** The cart address fields the completion check reads, as the cart stores them. */
export type CartShippingAddress = {
  country_code?: string | null
  province?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  postal_code?: string | null
}

export const INVALID_US_ZIP_MESSAGE =
  "Please enter a valid 5-digit US ZIP code so we can calculate sales tax."

/**
 * The problem that stops a cart from completing, or null when it can complete.
 * While a cart is edited the provider returns no tax for a missing or bad ZIP,
 * so nothing else stops an untaxed US order. Non-US and missing addresses are
 * not this module's business.
 */
export function usShippingAddressProblem(
  address: CartShippingAddress | null | undefined
): string | null {
  if (!address || !isUsCountry(address.country_code)) {
    return null
  }
  return toUsAddress({ ...address, province_code: address.province }) ? null : INVALID_US_ZIP_MESSAGE
}
