import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { AMBASSADOR_MODULE } from "../modules/ambassador"
import type AmbassadorModuleService from "../modules/ambassador/service"
import {
  AMBASSADOR_APPLICATION_SUBMITTED,
  ambassadorNotifyEmail,
  buildAmbassadorApplicationNotice,
} from "../utils/staff-notices"

const DELIVERY_EVENT = "guirui.email.ambassador-application"

/**
 * Emails the team a notice for a stored ambassador application. Runs in the
 * worker with retries, so a mail failure never loses or fails the application.
 */
export default async function ambassadorApplicationNoticeHandler(
  args: SubscriberArgs<{ id: string }>,
) {
  const { event, container } = args
  if (!(await isEmailDelivery(args, DELIVERY_EVENT, { id: event.data.id }))) return

  const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
  const [application] = await service.listAmbassadorApplications({ id: event.data.id })
  if (!application) {
    container.resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[Email] Ambassador application ${event.data.id} not found; skipping staff notice`)
    return
  }

  await dispatchServiceEmail(
    buildAmbassadorApplicationNotice(application, ambassadorNotifyEmail()),
    container,
    application.email,
  )
}

export const config: SubscriberConfig = {
  event: [AMBASSADOR_APPLICATION_SUBMITTED, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
