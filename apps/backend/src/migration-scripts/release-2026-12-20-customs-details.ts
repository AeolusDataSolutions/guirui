import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { fillCustomsDefaults } from "../scripts/chit-chats-setup"

/**
 * Release 2026-12-20 (LEON-547): customs details for Chit Chats labels.
 * Fills the HS code and origin on the free sample box and the Ritual
 * Preparation Set, and the sample box's declared value (5 USD, 7 CAD), where
 * empty. Does not touch shipping options. Safe to run again.
 */
export default async function releaseCustomsDetails({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const updated = await fillCustomsDefaults(container)
  logger.info(
    `Customs details: ${updated.length > 0 ? `updated ${updated.join(", ")}` : "nothing to update"}.`,
  )
}
