import type { MedusaContainer } from "@medusajs/framework/types"
import { ensureAmbassadorCampaign } from "../utils/ensure-ambassador-campaign"

/**
 * Release 2026-12-11: the "Ambassador pilot" campaign.
 *
 * POST /admin/ambassadors puts every new ambassador code in this campaign.
 * Its budget lets each customer email use one ambassador code in total.
 * Creates it only when no campaign has the identifier "ambassador-pilot", and
 * leaves an existing one untouched, so it is safe to rerun.
 */
export default async function releaseAmbassadorPilotCampaign({
  container,
}: {
  container: MedusaContainer
}) {
  await ensureAmbassadorCampaign(container)
}
