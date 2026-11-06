import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { buildPasswordReset } from "../utils/lifecycle-payloads"

/** Only customer resets are sent; entity_id is the customer's email. */
export default async function klaviyoPasswordResetHandler({
  event: { data },
  container,
}: SubscriberArgs<{
  entity_id: string
  actor_type: string
  token: string
  metadata?: Record<string, unknown>
}>) {
  if (data.actor_type !== "customer") {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  try {
    if (!data.entity_id || !data.token) {
      logger.warn("[Klaviyo] auth.password_reset without email or token; skipping event")
      return
    }

    const countryCode = data.metadata?.country_code
    await dispatchKlaviyoEvent(
      buildPasswordReset({
        email: data.entity_id,
        token: data.token,
        countryCode: typeof countryCode === "string" ? countryCode : undefined,
      }),
      logger
    )
  } catch (error) {
    logger.error("[Klaviyo] Error processing auth.password_reset:", error as any)
  }
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}
