import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { WholesaleEvents } from "../utils/wholesale"
import { decisionTimestamp, loadCompanyWithApplicant } from "../utils/wholesale-company-lookup"
import { buildApplicationApproved } from "../utils/wholesale-events"

/** Tells the applicant their wholesale application was approved. */
export default async function wholesaleCompanyApprovedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string; decisionAt?: string }>) {
  const { data } = event
  const occurrence = decisionTimestamp(data.decisionAt)
  if (!occurrence) return
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, { id: data.id, decisionAt: occurrence }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const found = await loadCompanyWithApplicant(container, data.id)
  if (!found) {
    logger.warn(`[Wholesale] Company ${data.id} or its applicant not found; skipping approved email`)
    return
  }

  if (found.company.status !== "approved" || decisionTimestamp(found.company.approved_at) !== occurrence) return
  const payload = buildApplicationApproved(found.company, found.applicant)
  payload.uniqueId = `${payload.uniqueId}-${occurrence}`

  await dispatchServiceEmail(payload, container)
}

const DELIVERY_EVENT = "guirui.email.wholesale-approved"

export const config: SubscriberConfig = {
  event: [WholesaleEvents.Approved, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
