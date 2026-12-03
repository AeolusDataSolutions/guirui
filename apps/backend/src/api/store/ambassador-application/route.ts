import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { klaviyoSignupWorkflow } from "../../../workflows/klaviyo-signup"
import type { StoreAmbassadorApplicationType } from "./validators"

export const POST = async (
  req: MedusaRequest<StoreAmbassadorApplicationType>,
  res: MedusaResponse
) => {
  const body = req.validatedBody

  // Bots fill the hidden field. Answer as if it worked so they learn nothing.
  if (body.company_website?.trim()) {
    res.status(201).json({ received: true })
    return
  }

  const [first_name, ...rest] = body.name.trim().split(/\s+/)

  // The "Submitted Ambassador Application" metric is what a Klaviyo flow
  // listens to in order to notify the team inbox.
  //
  // subscribe is false on purpose: the form has no consent checkbox, so the
  // applicant is never added to a marketing list. The profile and the event
  // are still recorded so the team can reply personally.
  await klaviyoSignupWorkflow(req.scope).run({
    input: {
      email: body.email,
      source: "Ambassador application",
      list: "newsletter",
      subscribe: false,
      first_name,
      last_name: rest.join(" ") || undefined,
      properties: {
        partner_type: "ambassador applicant",
        country: body.country,
      },
      event: {
        name: "Submitted Ambassador Application",
        properties: {
          name: body.name,
          country: body.country,
          where_you_share: body.where_you_share,
          message: body.message,
        },
      },
    },
  })

  res.status(201).json({ received: true })
}
