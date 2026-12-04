import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { createAmbassadorApplicationWorkflow } from "../../../workflows/ambassador/create-ambassador-application"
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

  // The team reads applications in the admin (GET /admin/ambassador-applications)
  // and replies personally. Nothing is sent to an email or marketing service:
  // the form has no consent checkbox, so the applicant is not put on any list.
  await createAmbassadorApplicationWorkflow(req.scope).run({
    input: {
      name: body.name,
      email: body.email.toLowerCase(),
      country: body.country,
      where_you_share: body.where_you_share,
      message: body.message || undefined,
    },
  })

  res.status(201).json({ received: true })
}
