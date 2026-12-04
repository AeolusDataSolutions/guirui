import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { subscribeToNewsletterWorkflow } from "../../../workflows/subscribe-to-newsletter"
import type { StoreNewsletterSignupType } from "./validators"

export const POST = async (
  req: MedusaRequest<StoreNewsletterSignupType>,
  res: MedusaResponse
) => {
  const { errors, result } = await subscribeToNewsletterWorkflow(req.scope).run({
    input: { email: req.validatedBody.email },
    throwOnError: false,
  })

  if (result?.retryAfter) {
    res.setHeader("Retry-After", String(result.retryAfter))
    res.status(429).json({ type: "rate_limit", message: "Please try again later." })
    return
  }

  if (errors.length || !result?.accepted) {
    res.status(503).json({
      type: "newsletter_unavailable",
      message: "Newsletter signup is temporarily unavailable. Please try again.",
    })
    return
  }

  res.status(202).json({ accepted: true })
}
