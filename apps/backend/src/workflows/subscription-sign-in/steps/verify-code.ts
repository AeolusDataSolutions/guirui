import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  createSubscriptionSignInChallengeStore,
} from "../../../utils/subscription-email-sign-in/challenge"
import { assertSubscriptionEmailSignInEnabled } from "../../../utils/subscription-email-sign-in/config"
import { resolveSubscriptionSignInActor } from "../../../utils/subscription-email-sign-in/identity"

export type VerifySubscriptionSignInCodeInput = {
  email: string
  codeDigest: string
}

export type VerifySubscriptionSignInCodeOutput =
  | { verified: false }
  | {
      verified: true
      customerId: string
      authIdentityId: string
    }

export const verifySubscriptionSignInCodeStepId =
  "verify-subscription-sign-in-code"

/**
 * Consumption happens before identity resolution, so a replayed or concurrent
 * correct code can never reach customer creation or token issuance.
 */
export const verifySubscriptionSignInCodeStep = createStep(
  verifySubscriptionSignInCodeStepId,
  async (
    input: VerifySubscriptionSignInCodeInput,
    { container },
  ): Promise<StepResponse<VerifySubscriptionSignInCodeOutput>> => {
    assertSubscriptionEmailSignInEnabled()

    const store = createSubscriptionSignInChallengeStore(container)
    const consumed = await store.consume(input.email, input.codeDigest)

    if (!consumed.verified) {
      return new StepResponse({ verified: false as const })
    }

    const actor = await resolveSubscriptionSignInActor(container, input.email)

    return new StepResponse({
      verified: true as const,
      customerId: actor.customerId,
      authIdentityId: actor.authIdentityId,
    })
  },
)
