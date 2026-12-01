import type { MedusaContainer } from "@medusajs/framework/types"
import { applyRetailLineupV3 } from "../scripts/retail-lineup-v3"

export default async function releaseRetailLineupV3({ container }: { container: MedusaContainer }) {
  await applyRetailLineupV3(container)
}
