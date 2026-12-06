import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SubscriptionSignInDisabledError } from "../../../../utils/subscription-email-sign-in/errors"
import { requestSubscriptionSignInCodeWorkflow } from "../../../../workflows/subscription-sign-in/request-code"
import type { StoreSubscriptionSignInRequestType } from "../validators"

export const POST = async (
  req: MedusaRequest<StoreSubscriptionSignInRequestType>,
  res: MedusaResponse,
) => {
  try {
    await requestSubscriptionSignInCodeWorkflow(req.scope).run({
      input: { email: req.validatedBody.email },
    })
  } catch (error) {
    if (error instanceof SubscriptionSignInDisabledError) {
      res.status(404).json({ type: "not_found", message: "Not found" })
      return
    }

    // Keep delivery and infrastructure failures out of the public response.
    req.scope.resolve(ContainerRegistrationKeys.LOGGER)
      .warn("Could not complete a subscription sign-in code request")
  }

  res.status(202).json({ accepted: true })
}
