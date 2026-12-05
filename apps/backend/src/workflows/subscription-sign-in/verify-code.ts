import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  verifySubscriptionSignInCodeStep,
  type VerifySubscriptionSignInCodeInput,
} from "./steps/verify-code"

export const verifySubscriptionSignInCodeWorkflow = createWorkflow(
  "verify-subscription-sign-in-code",
  function (input: VerifySubscriptionSignInCodeInput) {
    const result = verifySubscriptionSignInCodeStep(input)

    return new WorkflowResponse(result)
  },
)
