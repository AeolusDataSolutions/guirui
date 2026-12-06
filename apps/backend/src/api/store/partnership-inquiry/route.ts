import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { flattenAttribution } from "../../../utils/attribution"
import { captureServerEvent, pseudonymousDistinctId } from "../../../utils/posthog"
import { createPartnershipInquiryWorkflow } from "../../../workflows/partnership/create-partnership-inquiry"
import { subscribeToNewsletterWorkflow } from "../../../workflows/subscribe-to-newsletter"
import type { StorePartnershipInquiryType } from "./validators"

export const POST = async (
  req: MedusaRequest<StorePartnershipInquiryType>,
  res: MedusaResponse
) => {
  const body = req.validatedBody

  // Bots fill the hidden field. Answer as if it worked so they learn nothing.
  if (body.company_website?.trim()) {
    res.status(201).json({ received: true })
    return
  }

  // The team reads inquiries in Admin -> Partnerships and gets a staff notice
  // email from a worker subscriber. Newsletter consent is not stored with the
  // inquiry: it only starts the double opt-in below.
  await createPartnershipInquiryWorkflow(req.scope).run({
    input: {
      name: body.name,
      email: body.email.toLowerCase(),
      organization: body.organization,
      partnership_types: body.partnership_types,
      country: body.country,
      city: body.city || undefined,
      website_or_social: body.website_or_social || undefined,
      audience_reach: body.audience_reach,
      timeline: body.timeline || undefined,
      message: body.message || undefined,
    },
  })

  await captureServerEvent({
    distinctId: pseudonymousDistinctId("partnership", body.email),
    event: "partnership_inquiry_submitted",
    properties: {
      country: body.country,
      partnership_types: body.partnership_types,
      audience_reach: body.audience_reach,
      ...flattenAttribution(body.attribution),
    },
  })

  if (body.marketing_consent) {
    const subscription = await subscribeToNewsletterWorkflow(req.scope).run({
      input: { email: body.email.toLowerCase() },
      throwOnError: false,
    })
    res.status(201).json({ received: true, newsletter_accepted: !!subscription.result?.accepted })
    return
  }

  res.status(201).json({ received: true })
}
