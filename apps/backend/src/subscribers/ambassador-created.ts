import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { AMBASSADOR_MODULE } from "../modules/ambassador"
import type AmbassadorModuleService from "../modules/ambassador/service"
import { AmbassadorEvents, buildAmbassadorWelcome } from "../utils/ambassador-events"

const DELIVERY_EVENT = "guirui.email.ambassador-created"

/**
 * Emails a newly created ambassador their referral code, share links, and
 * payout details. Runs in the worker with retries.
 */
export default async function ambassadorCreatedHandler(
  args: SubscriberArgs<{ id: string }>,
) {
  const { event, container } = args
  if (!(await isEmailDelivery(args, DELIVERY_EVENT, { id: event.data.id }))) return

  const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
  const [ambassador] = await service.listAmbassadors({ id: event.data.id })
  if (!ambassador) {
    container.resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[Email] Ambassador ${event.data.id} not found; skipping welcome email`)
    return
  }

  if (ambassador.status !== "active") return

  await dispatchServiceEmail(buildAmbassadorWelcome(ambassador), container)
}

export const config: SubscriberConfig = {
  event: [AmbassadorEvents.Created, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
