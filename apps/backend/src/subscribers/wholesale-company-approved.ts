import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { WholesaleEvents } from "../utils/wholesale"
import { loadCompanyWithApplicant } from "../utils/wholesale-company-lookup"
import { buildApplicationApproved } from "../utils/wholesale-events"

/** Tells the applicant their wholesale application was approved. */
export default async function wholesaleCompanyApprovedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const found = await loadCompanyWithApplicant(container, data.id)
    if (!found) {
      logger.warn(`[Wholesale] Company ${data.id} or its applicant not found; skipping approved email`)
      return
    }

    await dispatchKlaviyoEvent(
      buildApplicationApproved(found.company, found.applicant),
      logger
    )
  } catch (error) {
    logger.error(`[Wholesale] Error processing company.approved for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: WholesaleEvents.Approved,
}
