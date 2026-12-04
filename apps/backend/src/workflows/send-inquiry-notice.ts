import { createHash } from "node:crypto"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { dispatchServiceEmail } from "../email/dispatch"
import { DEFAULT_WHOLESALE_NOTIFY_EMAIL } from "../utils/wholesale-events"

type InquiryNotice = {
  email: string
  name: string
  business_name: string
  city?: string
  country: string
  monthly_volume: string
  grades_of_interest: string[]
  message?: string
}

const DEDUPE_WINDOW_MS = 15 * 60_000

const sendCafeInquiryNoticeStep = createStep(
  "send-cafe-inquiry-notice",
  async (input: InquiryNotice, { container }) => {
    const window = Math.floor(Date.now() / DEDUPE_WINDOW_MS)
    const fingerprint = createHash("sha256")
      .update(JSON.stringify([input, window]))
      .digest("hex")

    const sent = await dispatchServiceEmail({
      metricName: "Wholesale Inquiry",
      profile: { email: process.env.WHOLESALE_NOTIFY_EMAIL || DEFAULT_WHOLESALE_NOTIFY_EMAIL },
      properties: {
        Name: input.name,
        Email: input.email,
        BusinessName: input.business_name,
        City: input.city,
        Country: input.country,
        MonthlyVolume: input.monthly_volume,
        Grades: input.grades_of_interest.join(", "),
        Message: input.message,
      },
      uniqueId: `cafe-inquiry-${fingerprint}`,
    }, container, input.email)

    return new StepResponse({ sent })
  },
)

export const sendInquiryNoticeWorkflow = createWorkflow(
  "send-inquiry-notice",
  (input: InquiryNotice) => new WorkflowResponse(sendCafeInquiryNoticeStep(input))
)
