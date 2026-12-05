import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { AMBASSADOR_MODULE } from "../modules/ambassador"
import type AmbassadorModuleService from "../modules/ambassador/service"
import {
  AmbassadorEvents,
  buildAmbassadorApplicationDeclined,
  buildAmbassadorApplicationInvited,
} from "../utils/ambassador-events"

const DELIVERY_EVENT = "guirui.email.ambassador-application-decision"

type Decision = "invited" | "declined"

/**
 * Emails the applicant when their ambassador application is marked invited or
 * declined. Runs in the worker with retries, so a mail failure never loses or
 * rolls back the status change.
 */
export default async function ambassadorApplicationDecisionHandler(
  args: SubscriberArgs<{ id: string; decision?: Decision }>,
) {
  const { event, container } = args
  const decision: Decision =
    event.name === AmbassadorEvents.ApplicationInvited
      ? "invited"
      : event.name === AmbassadorEvents.ApplicationDeclined
        ? "declined"
        : event.data.decision === "declined"
          ? "declined"
          : "invited"

  if (!(await isEmailDelivery(args, DELIVERY_EVENT, { id: event.data.id, decision }))) return

  const service: AmbassadorModuleService = container.resolve(AMBASSADOR_MODULE)
  const [application] = await service.listAmbassadorApplications({ id: event.data.id })
  if (!application) {
    container.resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[Email] Ambassador application ${event.data.id} not found; skipping ${decision} email`)
    return
  }

  if (application.status !== decision) return

  const payload = decision === "invited"
    ? buildAmbassadorApplicationInvited(application)
    : buildAmbassadorApplicationDeclined(application)

  await dispatchServiceEmail(payload, container)
}

export const config: SubscriberConfig = {
  event: [
    AmbassadorEvents.ApplicationInvited,
    AmbassadorEvents.ApplicationDeclined,
    DELIVERY_EVENT,
  ],
  context: { subscriberId: DELIVERY_EVENT },
}
