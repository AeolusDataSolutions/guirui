import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  resolveSubscriptionSignInSecret,
  subscriptionSignInCodeDigest,
} from "../../../../utils/subscription-email-sign-in/crypto"
import { createSubscriptionSignInToken } from "../../../../utils/subscription-email-sign-in/token"
import { verifySubscriptionSignInCodeWorkflow } from "../../../../workflows/subscription-sign-in/verify-code"
import type { StoreSubscriptionSignInVerifyType } from "../validators"

const unauthorized = (res: MedusaResponse) => {
  res.status(401).json({
    type: "unauthorized",
    message: "Invalid or expired sign-in code.",
  })
}

export const POST = async (
  req: MedusaRequest<StoreSubscriptionSignInVerifyType>,
  res: MedusaResponse,
) => {
  try {
    const { email, code } = req.validatedBody
    const codeDigest = subscriptionSignInCodeDigest(
      resolveSubscriptionSignInSecret(req.scope),
      email,
      code,
    )
    const { result } = await verifySubscriptionSignInCodeWorkflow(
      req.scope,
    ).run({
      input: { email, codeDigest },
    })

    if (!result?.verified) {
      unauthorized(res)
      return
    }

    // The workflow consumed the code and resolved the actor. Token signing
    // re-checks MFA, staff, employee and ownership right before issuance.
    const token = await createSubscriptionSignInToken(req.scope, {
      customerId: result.customerId,
      authIdentityId: result.authIdentityId,
      email,
    })

    res.status(200).json({ token })
  } catch {
    unauthorized(res)
  }
}
