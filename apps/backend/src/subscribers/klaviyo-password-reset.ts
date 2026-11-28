import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dispatchKlaviyoEvent } from "../utils/klaviyo"
import { buildPasswordReset } from "../utils/lifecycle-payloads"

/**
 * Company members reset on the wholesale host. A failed lookup falls back to
 * retail so the reset email is never lost.
 */
async function resolveAudience(
  container: SubscriberArgs<unknown>["container"],
  email: string,
  logger: { warn(message: string): void }
): Promise<"retail" | "wholesale"> {
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: ["id", "employee.company_id"],
      filters: { email, has_account: true },
    })
    return customer?.employee?.company_id ? "wholesale" : "retail"
  } catch {
    logger.warn("[Klaviyo] Could not look up the customer's company for the reset link; using the retail link")
    return "retail"
  }
}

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

    const audience = await resolveAudience(container, data.entity_id, logger)

    const countryCode = data.metadata?.country_code
    await dispatchKlaviyoEvent(
      buildPasswordReset({
        email: data.entity_id,
        token: data.token,
        countryCode: typeof countryCode === "string" ? countryCode : undefined,
        audience,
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
