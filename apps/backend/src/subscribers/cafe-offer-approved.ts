import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { dispatchServiceEmail } from "../email/dispatch"
import { WholesaleEvents } from "../utils/wholesale"
import { loadCompanyWithApplicant } from "../utils/wholesale-company-lookup"
import { buildCafeOfferSampleBoxCode } from "../utils/wholesale-events"
import {
  cafeOfferForCompany,
  ensureCafeOfferCode,
} from "../workflows/cafe-offer/ensure-cafe-offer-code"

const DELIVERY_EVENT = "guirui.email.cafe-offer-code"

/** Sent a minute after approval, so it lands after the approval email. */
const deliveryOptions = () => {
  const delay = Number(process.env.CAFE_OFFER_EMAIL_DELAY_MS ?? 60_000)
  return {
    attempts: 4,
    backoff: { type: "exponential", delay: 30_000 },
    removeOnFail: 100,
    delay: Number.isFinite(delay) && delay >= 0 ? delay : 60_000,
  }
}

/**
 * When a company that applied through a café outreach link is approved, at
 * once through the open link or by hand, it gets its own one-time sample box
 * code, and a separate email with that code follows the approval email.
 */
export default async function cafeOfferApprovedHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const companyId = event.data?.id
  if (!companyId) return

  if (event.name === WholesaleEvents.Approved) {
    const offer = await ensureCafeOfferCode(container, companyId)
    if (!offer?.promotion_code || process.env.SMTP_ENABLED !== "true") return
    await container.resolve(Modules.EVENT_BUS).emit(
      { name: DELIVERY_EVENT, data: { id: companyId } },
      deliveryOptions(),
    )
    return
  }

  const offer = await cafeOfferForCompany(container, companyId)
  if (!offer?.promotion_code) return
  const found = await loadCompanyWithApplicant(container, companyId)
  if (!found || found.company.status !== "approved") {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`[Cafe offer] Company ${companyId} not approved or not found; skipping code email`)
    return
  }
  await dispatchServiceEmail(
    buildCafeOfferSampleBoxCode(found.company, found.applicant, {
      promotion_code: offer.promotion_code,
    }),
    container,
  )
}

export const config: SubscriberConfig = {
  event: [WholesaleEvents.Approved, DELIVERY_EVENT],
  context: { subscriberId: DELIVERY_EVENT },
}
