import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  requestSubscriptionSignInCodeStep,
  type RequestSubscriptionSignInCodeInput,
} from "./steps/request-code"

export const requestSubscriptionSignInCodeWorkflow = createWorkflow(
  "request-subscription-sign-in-code",
  function (input: RequestSubscriptionSignInCodeInput) {
    const result = requestSubscriptionSignInCodeStep(input)

    return new WorkflowResponse(result)
  },
)
