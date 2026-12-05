import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { PARTNERSHIP_MODULE } from "../modules/partnership"
import type PartnershipModuleService from "../modules/partnership/service"
import {
  PARTNERSHIP_INQUIRY_SUBMITTED,
  buildPartnershipInquiryConfirmation,
  buildPartnershipInquiryNotice,
  partnershipNotifyEmail,
} from "../utils/staff-notices"

const DELIVERY_EVENT = "guirui.email.partnership-inquiry"

/**
 * Confirms receipt to the inquirer and emails the team a notice for a stored
 * partnership inquiry. Runs in the worker with retries, so a mail failure
 * never loses or fails the inquiry.
 */
export default async function partnershipInquiryNoticeHandler(
  args: SubscriberArgs<{ id: string }>,
) {
  const { event, container } = args
  if (!(await isEmailDelivery(args, DELIVERY_EVENT, { id: event.data.id }))) return

  const service: PartnershipModuleService = container.resolve(PARTNERSHIP_MODULE)
  const [inquiry] = await service.listPartnershipInquiries({ id: event.data.id })
  if (!inquiry) {
    container.resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[Email] Partnership inquiry ${event.data.id} not found; skipping staff notice`)
    return
  }

  const results = await Promise.allSettled([
    dispatchServiceEmail(buildPartnershipInquiryConfirmation(inquiry), container),
    dispatchServiceEmail(
      buildPartnershipInquiryNotice(inquiry, partnershipNotifyEmail()),
      container,
      inquiry.email,
    ),
  ])
  const failure = results.find((result) => result.status === "rejected")
  if (failure?.status === "rejected") throw failure.reason
}

export const config: SubscriberConfig = {
  event: [PARTNERSHIP_INQUIRY_SUBMITTED, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
