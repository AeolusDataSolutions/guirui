import { randomUUID } from "node:crypto"
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { setTimeout as delay } from "node:timers/promises"
import type { EmailAudience } from "../email/audience"
import { createSmtpMessageId, getSmtpDeliveryError, readSmtpConfig, sendSmtpEmail } from "../email/smtp"
import { renderServiceEmail } from "../email/templates"
import { buildPasswordReset, RESET_TOKEN_TTL_MINUTES } from "../utils/lifecycle-payloads"

/**
 * Company members reset on the wholesale host. A failed lookup falls back to
 * retail so the reset email is never lost.
 */
async function resolveAudience(
  container: SubscriberArgs<unknown>["container"],
  email: string,
  logger: { warn(message: string): void }
): Promise<EmailAudience> {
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
    logger.warn("[Email] Could not look up the customer's company for the reset link; using the retail link")
    return "retail"
  }
}

/** Only customer resets are sent; entity_id is the customer's email. */
export default async function emailPasswordResetHandler({
  event: { data, metadata },
  container,
}: SubscriberArgs<{
  entity_id: string
  actor_type: string
  token: string
  metadata?: Record<string, unknown>
}>) {
  if (process.env.SMTP_ENABLED !== "true" || data.actor_type !== "customer") {
    return
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  if (!data.entity_id || !data.token) {
    logger.warn("[Email] Missing required reset email input")
    return
  }

  const audience = await resolveAudience(container, data.entity_id, logger)
  const countryCode = data.metadata?.country_code
  const payload = buildPasswordReset({
    email: data.entity_id,
    token: data.token,
    countryCode: typeof countryCode === "string" ? countryCode : undefined,
    audience,
  })

  const issuedAt = metadata?.created_at ? new Date(metadata.created_at).getTime() : Date.now()
  const expiresAt = issuedAt + RESET_TOKEN_TTL_MINUTES * 60_000
  const expire = Math.ceil((expiresAt - Date.now()) / 1000)
  const rendered = await renderServiceEmail(payload)
  const smtp = readSmtpConfig()
  if (expire <= 0 || !rendered || !smtp || !payload.uniqueId) return

  // A short-lived lock is the dedupe marker. The reset URL stays in memory and
  // only the token hash goes in the lock key or stable Message-ID.
  const key = `guirui-email:${payload.uniqueId}`
  const locking = container.resolve(Modules.LOCKING)
  const ownerId = randomUUID()
  try {
    await locking.acquire(key, { ownerId, expire })
  } catch {
    return
  }

  for (const wait of [0, 1_000, 4_000]) {
    if (wait) await delay(wait)
    if (Date.now() >= expiresAt) return
    try {
      await sendSmtpEmail({
        ...rendered,
        to: data.entity_id,
        audience,
        messageId: createSmtpMessageId(key, smtp.from),
      })
      return
    } catch (error) {
      const failure = getSmtpDeliveryError(error)
      if (failure?.kind !== "transient") {
        logger.error(`[Email] Reset delivery failed (${failure?.code ?? "unknown"})`)
        return
      }
    }
  }
  await locking.release(key, { ownerId }).catch(() => undefined)
  logger.error("[Email] Customer reset delivery retries exhausted")
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}
