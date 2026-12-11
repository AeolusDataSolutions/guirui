import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { backfillOrderCodes } from "../scripts/order-codes"

/**
 * Release 2026-12-16: random public order codes (GR-XXXXXX) replace the
 * sequential order number customers see. Gives every existing order a code.
 * Emits no events. Safe to run again.
 */
export default async function releaseOrderCodes({ container }: { container: MedusaContainer }) {
  const assigned = await backfillOrderCodes(container)
  container
    .resolve(ContainerRegistrationKeys.LOGGER)
    .info(`Order codes: assigned ${assigned.length} existing order(s).`)
}
