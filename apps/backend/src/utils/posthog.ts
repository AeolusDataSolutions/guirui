import { createHash } from "node:crypto"
import { PostHog } from "posthog-node"

type Conversion = {
  recordId: string
  event:
    | "wholesale_application_submitted"
    | "ambassador_application_submitted"
    | "partnership_inquiry_submitted"
    | "order_placed"
  channel?: "retail" | "wholesale"
  hasPromotion?: boolean
  hasSubscription?: boolean
}

export function isServerPostHogEnabled(): boolean {
  return process.env.POSTHOG_DISABLED !== "true" && Boolean(process.env.POSTHOG_API_KEY?.trim())
}

// Deduplicate retries for the same conversion without identifying a person
// across separate conversions. Only generated record IDs enter this function.
function conversionUuid(input: Conversion): string {
  const bytes = createHash("sha256").update(input.event + ":" + input.recordId).digest()
  bytes[6] = (bytes[6] & 15) | 128
  bytes[8] = (bytes[8] & 63) | 128
  const hex = bytes.subarray(0, 16).toString("hex")
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-")
}

export async function captureServerEvent(
  input: Conversion,
  logger: { warn: (msg: string) => void }
): Promise<void> {
  if (!isServerPostHogEnabled()) return

  try {
    const id = conversionUuid(input)
    const client = new PostHog(process.env.POSTHOG_API_KEY!.trim(), {
      host: process.env.POSTHOG_HOST?.trim() || "https://us.i.posthog.com",
      flushAt: 1,
      flushInterval: 0,
    })
    client.capture({
      distinctId: id,
      uuid: id,
      event: input.event,
      properties: {
        $process_person_profile: false,
        $geoip_disable: true,
        ...(input.event === "order_placed" && {
          channel: input.channel,
          has_promotion: input.hasPromotion,
          has_subscription: input.hasSubscription,
        }),
      },
    })
    await client.shutdown()
  } catch {
    logger.warn("[PostHog] Conversion delivery failed")
  }
}
