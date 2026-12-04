import { createHash } from "node:crypto"
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../email/dispatch"
import { WholesaleEvents } from "../utils/wholesale"
import { decisionTimestamp, loadCompanyWithApplicant } from "../utils/wholesale-company-lookup"
import { buildApplicationRejected } from "../utils/wholesale-events"

/** Tells the applicant their wholesale application was rejected. */
export default async function wholesaleCompanyRejectedHandler({
  event,
  container,
  pluginOptions,
}: SubscriberArgs<{ id: string; decisionAt?: string; reasonDigest?: string }>) {
  const { data } = event
  const occurrence = decisionTimestamp(data.decisionAt)
  if (!occurrence) return
  const reasonDigest = data.reasonDigest
  if (!(await isEmailDelivery({ event, container, pluginOptions }, DELIVERY_EVENT, {
    id: data.id,
    decisionAt: occurrence,
    reasonDigest,
  }))) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const found = await loadCompanyWithApplicant(container, data.id, Boolean(reasonDigest))
  if (!found) {
    logger.warn(`[Wholesale] Company ${data.id} or its applicant not found; skipping rejected email`)
    return
  }

  if (found.company.status !== "rejected" || decisionTimestamp(found.company.rejected_at) !== occurrence) return
  const notes = found.company.notes
  const rejectionReason = reasonDigest && notes && createHash("sha256").update(notes).digest("hex") === reasonDigest
    ? notes
    : undefined
  const payload = buildApplicationRejected(found.company, found.applicant, rejectionReason)
  payload.uniqueId = `${payload.uniqueId}-${occurrence}`

  await dispatchServiceEmail(payload, container)
}

const DELIVERY_EVENT = "guirui.email.wholesale-rejected"

export const config: SubscriberConfig = {
  event: [WholesaleEvents.Rejected, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
