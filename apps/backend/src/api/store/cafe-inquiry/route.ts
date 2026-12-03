import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { sendInquiryNoticeWorkflow } from "../../../workflows/send-inquiry-notice"
import { subscribeToNewsletterWorkflow } from "../../../workflows/subscribe-to-newsletter"
import type { StoreCafeInquiryType } from "./validators"

export const POST = async (
  req: MedusaRequest<StoreCafeInquiryType>,
  res: MedusaResponse
) => {
  const { marketing_consent, ...details } = req.validatedBody
  const { errors, result } = await sendInquiryNoticeWorkflow(req.scope).run({
    input: details,
    throwOnError: false,
  })

  if (errors.length || !result?.sent) {
    res.status(503).json({ type: "inquiry_unavailable", message: "Your inquiry could not be sent. Please try again." })
    return
  }

  if (marketing_consent) {
    const subscription = await subscribeToNewsletterWorkflow(req.scope).run({
      input: { email: details.email },
      throwOnError: false,
    })
    res.status(201).json({ received: true, newsletter_accepted: !!subscription.result?.accepted })
    return
  }

  res.status(201).json({ received: true })
}
