import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createCampaignsWorkflow } from "@medusajs/medusa/core-flows"
import {
  AMBASSADOR_CAMPAIGN_BUDGET,
  AMBASSADOR_CAMPAIGN_IDENTIFIER,
  AMBASSADOR_CAMPAIGN_NAME,
} from "./ambassador"

export type EnsureCampaignResult = { created: boolean; id: string }

/**
 * Creates the "Ambassador pilot" campaign when no campaign has the identifier
 * "ambassador-pilot". An existing one is left exactly as it is (the admin may
 * have edited it) and only logged, so this is safe to run again.
 */
export async function ensureAmbassadorCampaign(
  container: MedusaContainer
): Promise<EnsureCampaignResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: existing } = await query.graph({
    entity: "campaign",
    fields: [
      "id",
      "name",
      "campaign_identifier",
      "budget.type",
      "budget.attribute",
      "budget.limit",
      "budget.used",
    ],
    filters: { campaign_identifier: AMBASSADOR_CAMPAIGN_IDENTIFIER },
  })

  if (existing[0]) {
    const campaign = existing[0]
    const budget = campaign.budget
      ? `budget ${campaign.budget.type}, limit ${campaign.budget.limit}, attribute ${campaign.budget.attribute ?? "none"}, used ${campaign.budget.used}`
      : "no budget"
    logger.info(
      `Ambassador campaign: "${campaign.name}" (${campaign.id}) already exists with ${budget}. Left unchanged.`
    )
    return { created: false, id: campaign.id }
  }

  const { result } = await createCampaignsWorkflow(container).run({
    input: {
      campaignsData: [
        {
          name: AMBASSADOR_CAMPAIGN_NAME,
          campaign_identifier: AMBASSADOR_CAMPAIGN_IDENTIFIER,
          budget: { ...AMBASSADOR_CAMPAIGN_BUDGET },
        },
      ],
    },
  })
  logger.info(
    `Ambassador campaign: created "${AMBASSADOR_CAMPAIGN_NAME}" (${result[0].id}) with a one-use-per-email budget.`
  )
  return { created: true, id: result[0].id }
}
