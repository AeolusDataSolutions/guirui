import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { flattenAttribution } from "../../../utils/attribution"
import { captureServerEvent, pseudonymousDistinctId } from "../../../utils/posthog"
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

  // The team reads applications in the admin and gets a staff notice email from
  // a worker subscriber. The form has no consent checkbox, so the applicant is
  // not put on any list.
  await createAmbassadorApplicationWorkflow(req.scope).run({
    input: {
      name: body.name,
      email: body.email.toLowerCase(),
      country: body.country,
      where_you_share: body.where_you_share,
      message: body.message || undefined,
    },
  })

  await captureServerEvent({
    distinctId: pseudonymousDistinctId("ambassador-app", body.email),
    event: "ambassador_application_submitted",
    properties: {
      country: body.country,
      ...flattenAttribution(body.attribution),
    },
  })

  res.status(201).json({ received: true })
}
