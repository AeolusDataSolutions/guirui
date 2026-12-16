import type { MedusaContainer } from "@medusajs/framework/types"
import releaseWholesaleShippingPolicy from "./release-2026-12-09-wholesale-shipping-policy"

/**
 * Release 2026-12-15: the 12-13 release took the USPS Ground Advantage option
 * for the retail standard one, hid it from wholesale carts and removed its
 * wholesale prices. Running the corrected policy again restores both, and does
 * nothing where they are already right (production was repaired by hand on
 * 2026-12-11). LEON-510.
 */
export default async function releaseRepairUsWholesaleShipping({
  container,
}: {
  container: MedusaContainer
}) {
  await releaseWholesaleShippingPolicy({ container })
}
