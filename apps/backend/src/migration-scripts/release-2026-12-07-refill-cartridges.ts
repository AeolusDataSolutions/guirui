import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { RETAIL_TEA_PRICES } from "../scripts/retail-catalog-v3"
import { applyRetailLineupV3 } from "../scripts/retail-lineup-v3"
import { syncVariantBasePrices } from "../scripts/variant-prices"

/**
 * Release 2026-12-07: add the 30g Refill format (GR-CM-R30, GR-HJ-R30) to the
 * retail teas, then bring every tea variant to its catalog price. Ceremonial
 * Matcha moves to US$38 / C$52 (tin) and US$30 / C$42 (sticks, retired in release 2026-12-14). Both steps only
 * change what differs, so rerunning them is safe.
 */
export default async function releaseRefillCartridges({ container }: { container: MedusaContainer }) {
  await applyRetailLineupV3(container)
  const repriced = await syncVariantBasePrices(container, RETAIL_TEA_PRICES)
  container.resolve(ContainerRegistrationKeys.LOGGER)
    .info(`Refill cartridges: repriced ${repriced.length ? repriced.join(", ") : "no"} tea variants.`)
}
