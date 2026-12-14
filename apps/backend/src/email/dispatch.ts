import type { SubscriberArgs } from "@medusajs/framework"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import type { EmailEventPayload } from "./payload"
import { getSmtpDeliveryError, type SmtpAttachment } from "./smtp"
import { renderServiceEmail } from "./templates"

const RETRY_OPTIONS = {
  attempts: 4,
  backoff: { type: "exponential", delay: 30_000 },
  removeOnFail: 100,
}

export async function isEmailDelivery<T>(
  { event, container }: SubscriberArgs<T>,
  deliveryEvent: string,
  references: object,
): Promise<boolean> {
  if (process.env.SMTP_ENABLED !== "true") return false
  if (event.name === deliveryEvent) return true

  const events = container.resolve(Modules.EVENT_BUS)
  await events.emit({
    name: deliveryEvent,
    data: references,
    metadata: { source_event: event.name, source_created_at: event.metadata?.created_at },
  }, RETRY_OPTIONS)
  return false
}

export async function dispatchServiceEmail(
  payload: EmailEventPayload,
  container: MedusaContainer,
  replyTo?: string,
  attachments?: SmtpAttachment[],
): Promise<boolean> {
  if (process.env.SMTP_ENABLED !== "true") return false

  const rendered = await renderServiceEmail(payload)
  if (!payload.uniqueId || !payload.profile.email || !rendered) {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    logger.warn(`[Email] Missing renderable message or recipient for ${payload.metricName}`)
    return false
  }

  const key = `guirui-email:${payload.uniqueId}`
  const locking = container.resolve(Modules.LOCKING)
  const notifications = container.resolve(Modules.NOTIFICATION)
  try {
    return await locking.execute(key, async () => {
      const [previous] = await notifications.listNotifications({ resource_id: key })
      if (previous?.provider_data?.email_terminal) return false
      if (previous?.status === "success") return true
      if (previous?.status === "pending") {
        container.resolve(ContainerRegistrationKeys.LOGGER)
          .warn(`[Email] Pending delivery for ${key} requires reconciliation`)
        return false
      }

      await notifications.createNotifications({
        to: payload.profile.email,
        channel: "email",
        template: payload.metricName,
        idempotency_key: key,
        content: rendered,
        resource_id: key,
        provider_data: replyTo ? { reply_to: replyTo } : {},
        ...(attachments?.length
          ? {
              attachments: attachments.map((attachment) => ({
                filename: attachment.filename,
                content: attachment.content,
                content_type: attachment.contentType,
              })),
            }
          : {}),
      })
      return true
    }, { timeout: 90 })
  } catch (error) {
    const failure = getSmtpDeliveryError(error)
    if (!failure || failure.kind === "transient") throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `[Email] Retryable delivery failure for ${key}`)
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    logger.error(`[Email] ${failure.kind} delivery failure for ${key} (${failure.code})`)
    return false
  }
}

export async function dispatchServiceEmails(
  messages: EmailEventPayload[],
  container: MedusaContainer,
): Promise<void> {
  const results = await Promise.allSettled(messages.map((payload) => dispatchServiceEmail(payload, container)))
  const failure = results.find((result) => result.status === "rejected")
  if (failure?.status === "rejected") throw failure.reason
}
