import { MedusaContainer } from "@medusajs/framework"
import { setupReturns } from "../scripts/returns-setup"

/**
 * Adds the return reasons customers pick on the storefront and the
 * return-by-mail shipping option. Only creates what is missing, so re-runs
 * are harmless.
 */
export default async function releaseReturnsSetup({
  container,
}: {
  container: MedusaContainer
}) {
  await setupReturns(container)
}
