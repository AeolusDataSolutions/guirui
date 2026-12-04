import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { createPartnershipInquiryWorkflow } from "../../../workflows/partnership/create-partnership-inquiry"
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

  // The team reads inquiries in Admin -> Partnerships (GET
  // /admin/partnership-inquiries) and replies personally. Nothing is sent to
  // an email or marketing service: the form has no consent checkbox, so the
  // sender is not put on any list.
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

  res.status(201).json({ received: true })
}
