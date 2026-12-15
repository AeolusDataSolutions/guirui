import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmails, isEmailDelivery } from "../email/dispatch"
import { WholesaleEvents } from "../utils/wholesale"
import { loadCompanyWithApplicant } from "../utils/wholesale-company-lookup"
import {
  DEFAULT_WHOLESALE_NOTIFY_EMAIL,
  buildApplicationInternalNotice,
  buildApplicationReceived,
} from "../utils/wholesale-events"

/**
 * Confirms receipt to the applicant and notifies the wholesale inbox. An
 * invited applicant is already approved and gets the approval email instead.
 */
export default async function wholesaleApplicationSubmittedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string; invited?: true }>) {
  const { data } = event
  const references = { id: data.id, ...(data.invited && { invited: true }) }
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, references))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const found = await loadCompanyWithApplicant(container, data.id)
  if (!found) {
    logger.warn(`[Wholesale] Company ${data.id} or its applicant not found; skipping application emails`)
    return
  }

  const notifyEmail =
    process.env.WHOLESALE_NOTIFY_EMAIL || DEFAULT_WHOLESALE_NOTIFY_EMAIL
  await dispatchServiceEmails([
    ...(data.invited
      ? []
      : [buildApplicationReceived(found.company, found.applicant)]),
    buildApplicationInternalNotice(found.company, found.applicant, notifyEmail),
  ], container)
}

const DELIVERY_EVENT = "guirui.email.wholesale-application"

export const config: SubscriberConfig = {
  event: [WholesaleEvents.ApplicationSubmitted, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
