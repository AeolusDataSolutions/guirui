import type { NotificationTypes } from "@medusajs/framework/types"
import { AbstractNotificationProviderService } from "@medusajs/framework/utils"
import { emailAudience } from "../../email/audience"
import {
  createSmtpMessageId,
  createSmtpSender,
  readSmtpConfig,
  SmtpDeliveryError,
} from "../../email/smtp"

type SmtpNotification = NotificationTypes.ProviderSendNotificationDTO & {
  // The Notification Module passes this field through from createNotifications.
  idempotency_key?: string | null
}

export class SmtpNotificationProvider extends AbstractNotificationProviderService {
  static identifier = "notification-smtp"

  private readonly from: string
  private readonly sendEmail: ReturnType<typeof createSmtpSender>

  constructor() {
    super()
    const config = readSmtpConfig()
    if (!config) throw new SmtpDeliveryError("smtp_disabled")

    this.from = config.from
    this.sendEmail = createSmtpSender(config)
  }

  async send(notification: SmtpNotification): Promise<NotificationTypes.ProviderSendNotificationResultsDTO> {
    const { content, idempotency_key: reference, provider_data: providerData, template, to } = notification

    try {
      if (notification.channel !== "email" || !content?.subject || notification.attachments?.length) {
        throw new SmtpDeliveryError("invalid_message")
      }

      const replyTo = providerData?.reply_to
      const id = await this.sendEmail({
        to,
        subject: content.subject,
        text: content.text ?? "",
        html: content.html,
        replyTo: typeof replyTo === "string" ? replyTo : undefined,
        audience: emailAudience(template),
        messageId: reference ? createSmtpMessageId(reference, this.from) : undefined,
      })

      return { id }
    } catch (error) {
      // Medusa persists provider_data when it finalizes the failed notification.
      if (providerData && error instanceof SmtpDeliveryError && error.kind !== "transient") {
        providerData.email_terminal = error.kind
      }
      throw error
    }
  }
}
