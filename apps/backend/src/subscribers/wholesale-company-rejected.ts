import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { WholesaleEvents } from "../utils/wholesale"
import { loadCompanyWithApplicant } from "../utils/wholesale-company-lookup"
import { buildApplicationRejected } from "../utils/wholesale-events"

/** Tells the applicant their wholesale application was rejected. */
export default async function wholesaleCompanyRejectedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; reason?: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const found = await loadCompanyWithApplicant(container, data.id)
    if (!found) {
      logger.warn(`[Wholesale] Company ${data.id} or its applicant not found; skipping rejected email`)
      return
    }

    await dispatchKlaviyoEvent(
      buildApplicationRejected(found.company, found.applicant, data.reason),
      logger
    )
  } catch (error) {
    logger.error(`[Wholesale] Error processing company.rejected for ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: WholesaleEvents.Rejected,
}
