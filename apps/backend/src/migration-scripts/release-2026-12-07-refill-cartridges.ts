import type { MedusaContainer } from "@medusajs/framework/types"
import { applyRetailLineupV3 } from "../scripts/retail-lineup-v3"

/**
 * Release 2026-12-07: add the 30g Refill format (GR-CM-R30, GR-HJ-R30) to the
 * retail teas. The lineup apply only adds what is missing, so rerunning it is safe.
 */
export default async function releaseRefillCartridges({ container }: { container: MedusaContainer }) {
  await applyRetailLineupV3(container)
}
