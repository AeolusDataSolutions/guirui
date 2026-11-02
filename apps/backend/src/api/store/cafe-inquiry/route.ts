import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { klaviyoSignupWorkflow } from "../../../workflows/klaviyo-signup"
import type { StoreCafeInquiryType } from "./validators"

export const POST = async (
  req: MedusaRequest<StoreCafeInquiryType>,
  res: MedusaResponse
) => {
  const body = req.validatedBody
  const [first_name, ...rest] = body.name.trim().split(/\s+/)

  const details = {
    business_name: body.business_name,
    city: body.city,
    country: body.country,
    monthly_volume: body.monthly_volume,
    grades_of_interest: body.grades_of_interest,
  }

  // The "Submitted Cafe Inquiry" metric is what a Klaviyo flow listens to in
  // order to notify the wholesale team and send the Flight offer.
  await klaviyoSignupWorkflow(req.scope).run({
    input: {
      email: body.email,
      source: "Cafe inquiry",
      list: "cafe",
      subscribe: body.marketing_consent,
      first_name,
      last_name: rest.join(" ") || undefined,
      properties: { customer_type: "cafe", ...details },
      event: {
        name: "Submitted Cafe Inquiry",
        properties: { ...details, message: body.message },
      },
    },
  })

  res.status(201).json({ received: true })
}
