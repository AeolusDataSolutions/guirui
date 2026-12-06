import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { sendSubscriptionSignInEmail } from "../../../email/subscription-sign-in"
import {
  createSubscriptionSignInChallengeStore,
} from "../../../utils/subscription-email-sign-in/challenge"
import { assertSubscriptionEmailSignInEnabled } from "../../../utils/subscription-email-sign-in/config"
import { normalizeEmail } from "../../../utils/subscription-email-sign-in/email"
import { SubscriptionSignInUnavailableError } from "../../../utils/subscription-email-sign-in/errors"

export type RequestSubscriptionSignInCodeInput = {
  email: string
}

export const requestSubscriptionSignInCodeStepId =
  "request-subscription-sign-in-code"

/**
 * The code is generated, stored as a digest and delivered inside this one
 * step. It never leaves the step as output, so it cannot be persisted with the
 * workflow execution.
 */
export const requestSubscriptionSignInCodeStep = createStep(
  requestSubscriptionSignInCodeStepId,
  async (input: RequestSubscriptionSignInCodeInput, { container }) => {
    assertSubscriptionEmailSignInEnabled()

    const store = createSubscriptionSignInChallengeStore(container)
    const challenge = await store.issue(input.email)

    if (challenge.issued) {
      try {
        await sendSubscriptionSignInEmail({
          to: normalizeEmail(input.email),
          code: challenge.code,
        })
      } catch {
        // Never surface delivery details (and never log the code).
        throw new SubscriptionSignInUnavailableError()
      }
    }

    return new StepResponse({ accepted: true as const })
  },
)
