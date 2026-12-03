import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { klaviyoSignupWorkflow } from "../../../workflows/klaviyo-signup"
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

  const [first_name, ...rest] = body.name.trim().split(/\s+/)

  const details = {
    organization: body.organization,
    partnership_types: body.partnership_types,
    country: body.country,
    city: body.city,
    website_or_social: body.website_or_social,
    audience_reach: body.audience_reach,
    timeline: body.timeline,
  }

  // The "Submitted Partnership Inquiry" metric is what a Klaviyo flow listens
  // to in order to notify the team inbox.
  await klaviyoSignupWorkflow(req.scope).run({
    input: {
      email: body.email,
      source: "Partnership inquiry",
      list: "newsletter",
      subscribe: body.marketing_consent,
      first_name,
      last_name: rest.join(" ") || undefined,
      properties: {
        partner_type: "partner",
        organization: body.organization,
        country: body.country,
        city: body.city,
      },
      event: {
        name: "Submitted Partnership Inquiry",
        properties: { ...details, message: body.message },
      },
    },
  })

  res.status(201).json({ received: true })
}
