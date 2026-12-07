import type { MedusaContainer } from "@medusajs/framework/types"
import releaseWholesaleShippingPolicy from "./release-2026-12-09-wholesale-shipping-policy"

/**
 * Release 2026-12-12: switches US and Canada wholesale delivery methods to
 * USPS Ground Advantage ($13.65 flat) and Canada Post Standard Parcel ($15.95
 * CAD flat), hiding retail Standard & Express options from wholesale carts.
 */
export default async function releaseWholesaleCarrierShipping({
  container,
}: {
  container: MedusaContainer
}) {
  await releaseWholesaleShippingPolicy({ container })
}
