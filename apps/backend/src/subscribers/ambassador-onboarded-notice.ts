import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { AMBASSADOR_MODULE } from "../modules/ambassador"
import type AmbassadorModuleService from "../modules/ambassador/service"
import { AmbassadorEvents, buildAmbassadorOnboardedNotice } from "../utils/ambassador-events"
import { ambassadorNotifyEmail } from "../utils/staff-notices"

const DELIVERY_EVENT = "guirui.email.ambassador-onboarded"

/**
 * Emails the team when an invited ambassador finishes self-service onboarding
 * (including their starter-tin shipping address). Runs in the worker with retries.
 */
export default async function ambassadorOnboardedNoticeHandler(
  args: SubscriberArgs<{ id: string }>,
) {
  const { event, container } = args
  if (!(await isEmailDelivery(args, DELIVERY_EVENT, { id: event.data.id }))) return

  const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
  const [ambassador] = await service.listAmbassadors({ id: event.data.id })
  if (!ambassador) {
    container.resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[Email] Ambassador ${event.data.id} not found; skipping onboarded notice`)
    return
  }

  await dispatchServiceEmail(
    buildAmbassadorOnboardedNotice(ambassador, ambassadorNotifyEmail()),
    container,
    ambassador.email,
  )
}

export const config: SubscriberConfig = {
  event: [AmbassadorEvents.Onboarded, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
