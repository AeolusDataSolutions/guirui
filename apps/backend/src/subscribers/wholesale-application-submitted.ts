import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { WholesaleEvents } from "../utils/wholesale"
import { loadCompanyWithApplicant } from "../utils/wholesale-company-lookup"
import {
  DEFAULT_WHOLESALE_NOTIFY_EMAIL,
  buildApplicationInternalNotice,
  buildApplicationReceived,
} from "../utils/wholesale-events"

/** Confirms receipt to the applicant and notifies the wholesale inbox. */
export default async function wholesaleApplicationSubmittedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    const found = await loadCompanyWithApplicant(container, data.id)
    if (!found) {
      logger.warn(`[Wholesale] Company ${data.id} or its applicant not found; skipping application emails`)
      return
    }

    const notifyEmail =
      process.env.WHOLESALE_NOTIFY_EMAIL || DEFAULT_WHOLESALE_NOTIFY_EMAIL
    await dispatchKlaviyoEvent(
      buildApplicationReceived(found.company, found.applicant),
      logger
    )
    await dispatchKlaviyoEvent(
      buildApplicationInternalNotice(found.company, found.applicant, notifyEmail),
      logger
    )
  } catch (error) {
    logger.error(`[Wholesale] Error processing application for company ${data.id}:`, error as any)
  }
}

export const config: SubscriberConfig = {
  event: WholesaleEvents.ApplicationSubmitted,
}
