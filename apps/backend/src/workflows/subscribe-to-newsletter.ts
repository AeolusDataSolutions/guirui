import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { subscribeNewsletterAddress } from "../utils/listmonk"

const subscribeToNewsletterListStep = createStep(
  "subscribe-to-newsletter-list",
  async ({ email }: { email: string }) => {
    const result = await subscribeNewsletterAddress(email)
    return new StepResponse(result.retryAfter ? { accepted: false, retryAfter: result.retryAfter } : { accepted: true })
  }
)

export const subscribeToNewsletterWorkflow = createWorkflow(
  "subscribe-to-newsletter",
  (input: { email: string }) => new WorkflowResponse(subscribeToNewsletterListStep(input))
)
