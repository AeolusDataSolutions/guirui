import { MedusaContainer } from "@medusajs/framework"
import { setupWholesale } from "../scripts/wholesale-setup"

/**
 * Creates the wholesale sales channel, its publishable key, the approved
 * customer group and its price list. Only creates what is missing, so re-runs
 * are harmless.
 */
export default async function releaseWholesaleSetup({
  container,
}: {
  container: MedusaContainer
}) {
  await setupWholesale(container)
}
