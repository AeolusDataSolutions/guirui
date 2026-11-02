import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { klaviyoSignupWorkflow } from "../../../workflows/klaviyo-signup"
import type { StoreNewsletterSignupType } from "./validators"

export const POST = async (
  req: MedusaRequest<StoreNewsletterSignupType>,
  res: MedusaResponse
) => {
  const { email, source, first_name, properties } = req.validatedBody

  await klaviyoSignupWorkflow(req.scope).run({
    input: {
      email,
      source,
      first_name,
      list: "newsletter",
      subscribe: true,
      properties,
    },
  })

  res.status(201).json({ subscribed: true })
}
