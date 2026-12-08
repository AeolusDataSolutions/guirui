import type { MedusaContainer } from "@medusajs/framework/types"
import releaseWholesaleShippingPolicy from "./release-2026-12-09-wholesale-shipping-policy"

/**
 * Release 2026-12-13: removes the legacy "; you pay shipping." note from the
 * existing free-sample-box product description.
 */
export default async function releaseSampleBoxDescription({
  container,
}: {
  container: MedusaContainer
}) {
  await releaseWholesaleShippingPolicy({ container })
}
