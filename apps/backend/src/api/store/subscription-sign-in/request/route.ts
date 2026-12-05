import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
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

    // Delivery and shared-state failures are fail-closed and deliberately
    // indistinguishable from any other temporary outage.
    res.status(503).json({
      type: "service_unavailable",
      message: "Sign-in is temporarily unavailable. Please try again.",
    })
    return
  }

  res.status(202).json({ accepted: true })
}
