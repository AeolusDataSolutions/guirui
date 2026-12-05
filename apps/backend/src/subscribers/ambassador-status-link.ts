import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { AMBASSADOR_MODULE } from "../modules/ambassador"
import type AmbassadorModuleService from "../modules/ambassador/service"
import { AmbassadorEvents, buildAmbassadorStatusLink } from "../utils/ambassador-events"

const DELIVERY_EVENT = "guirui.email.ambassador-status-link"

/**
 * Emails a 24-hour magic-link status URL when an ambassador requests to check
 * their referrals and accrued payouts. Runs in the worker with retries.
 */
export default async function ambassadorStatusLinkHandler(
  args: SubscriberArgs<{ id: string; requestId: string }>,
) {
  const { event, container } = args
  if (
    !(await isEmailDelivery(args, DELIVERY_EVENT, {
      id: event.data.id,
      requestId: event.data.requestId,
    }))
  ) {
    return
  }

  const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
  const [ambassador] = await service.listAmbassadors({ id: event.data.id })
  if (!ambassador) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[Email] Ambassador ${event.data.id} not found; skipping status link email`)
    return
  }

  await dispatchServiceEmail(
    buildAmbassadorStatusLink(ambassador, event.data.requestId),
    container,
  )
}

export const config: SubscriberConfig = {
  event: [AmbassadorEvents.StatusLinkRequested, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
