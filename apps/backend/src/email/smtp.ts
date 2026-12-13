import { createHash, randomUUID } from "node:crypto"
import { isIP } from "node:net"
import { createTransport } from "nodemailer"
import { z } from "@medusajs/framework/zod"
import type { EmailAudience } from "./audience"

export type SmtpConfig = {
  host: string
  port: number
  user: string
  password: string
  from: string
  wholesaleFrom?: string
  replyTo?: string
  allowedRecipients?: ReadonlySet<string>
  allowedRecipientDomains?: ReadonlySet<string>
}

export type SmtpAttachment = {
  filename: string
  content: string
  contentType: "application/pdf"
}

export type SmtpMessage = {
  to: string
  subject: string
  text: string
  html?: string
  replyTo?: string
  messageId?: string
  audience?: EmailAudience
  attachments?: SmtpAttachment[]
}

const deliveryErrors = {
  smtp_disabled: "permanent",
  invalid_message: "permanent",
  recipient_not_allowed: "permanent",
  smtp_rejected: "permanent",
  smtp_auth_failed: "permanent",
  smtp_tls_failed: "permanent",
  smtp_unavailable: "transient",
  smtp_deferred: "transient",
  smtp_outcome_unknown: "ambiguous",
  smtp_partial_delivery: "ambiguous",
} as const

type SmtpDeliveryCode = keyof typeof deliveryErrors

export class SmtpDeliveryError extends Error {
  readonly kind: (typeof deliveryErrors)[SmtpDeliveryCode]

  constructor(readonly code: SmtpDeliveryCode) {
    super(`SMTP delivery failed (${code})`)
    this.name = "SmtpDeliveryError"
    this.kind = deliveryErrors[code]
  }
}

export class SmtpConfigError extends Error {
  constructor(setting: keyof NodeJS.ProcessEnv, requirement: string) {
    super(`${setting} ${requirement} when SMTP_ENABLED=true`)
    this.name = "SmtpConfigError"
  }
}

export function getSmtpDeliveryError(error: unknown): SmtpDeliveryError | undefined {
  if (error instanceof SmtpDeliveryError) return error
  if (!(error instanceof Error)) return undefined

  // Medusa's Notification Module serializes provider errors to their message.
  const match = /^Failed to send notification with id noti_[A-Za-z0-9]+:\r?\nSMTP delivery failed \(([a-z_]+)\)$/.exec(error.message)
  const code = match?.[1] as SmtpDeliveryCode | undefined
  if (code && Object.prototype.hasOwnProperty.call(deliveryErrors, code)) {
    return new SmtpDeliveryError(code)
  }
}

const email = z.string().max(254).email()
const hostname = /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)*[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/
const messageIdPattern = /^<[A-Za-z0-9._-]+@[A-Za-z0-9.-]+>$/
const pdfFilenamePattern = /^[A-Za-z0-9._-]{1,120}\.pdf$/
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024

function decodeAttachments(
  attachments: SmtpAttachment[] | undefined,
): { filename: string; content: Buffer; contentType: "application/pdf" }[] | undefined {
  if (!attachments?.length) return undefined

  let totalBytes = 0
  const decoded: { filename: string; content: Buffer; contentType: "application/pdf" }[] = []

  for (const attachment of attachments) {
    if (
      !attachment ||
      attachment.contentType !== "application/pdf" ||
      typeof attachment.filename !== "string" ||
      !pdfFilenamePattern.test(attachment.filename) ||
      typeof attachment.content !== "string" ||
      !attachment.content.trim()
    ) {
      throw new SmtpDeliveryError("invalid_message")
    }

    const buffer = Buffer.from(attachment.content, "base64")
    if (!buffer.length || totalBytes + buffer.length > MAX_ATTACHMENT_BYTES) {
      throw new SmtpDeliveryError("invalid_message")
    }

    totalBytes += buffer.length
    decoded.push({
      filename: attachment.filename,
      content: buffer,
      contentType: "application/pdf",
    })
  }

  return decoded
}

function parseRecipients(value: string): string[] | undefined {
  if (typeof value !== "string" || /[\r\n]/.test(value)) return undefined

  const recipients = value.split(",").map((recipient) => recipient.trim())
  if (recipients.some((recipient) => !email.safeParse(recipient).success)) return undefined

  return recipients
}

export function readSmtpConfig(env: NodeJS.ProcessEnv = process.env): SmtpConfig | undefined {
  if (env.SMTP_ENABLED !== "true") return undefined

  const host = env.SMTP_HOST?.trim()
  if (!host || host.length > 253 || !hostname.test(host) || isIP(host)) {
    throw new SmtpConfigError("SMTP_HOST", "must be a DNS hostname")
  }

  const portValue = env.SMTP_PORT?.trim() || "465"
  const port = Number(portValue)
  if (!/^\d+$/.test(portValue) || port < 1 || port > 65535) {
    throw new SmtpConfigError("SMTP_PORT", "must be an integer from 1 to 65535")
  }

  const user = env.SMTP_USER?.trim()
  if (!user) throw new SmtpConfigError("SMTP_USER", "is required")

  const password = env.SMTP_PASSWORD
  if (!password?.trim()) throw new SmtpConfigError("SMTP_PASSWORD", "is required")

  const from = env.SMTP_FROM?.trim()
  if (!from || !email.safeParse(from).success) {
    throw new SmtpConfigError("SMTP_FROM", "must be a single email address")
  }

  const wholesaleFrom = env.SMTP_WHOLESALE_FROM?.trim() || undefined
  if (wholesaleFrom && !email.safeParse(wholesaleFrom).success) {
    throw new SmtpConfigError("SMTP_WHOLESALE_FROM", "must be a single email address")
  }

  const replyTo = env.SMTP_REPLY_TO?.trim() || undefined
  if (replyTo && !email.safeParse(replyTo).success) {
    throw new SmtpConfigError("SMTP_REPLY_TO", "must be a single email address")
  }

  let allowedRecipients: ReadonlySet<string> | undefined
  if (env.SMTP_ALLOWED_RECIPIENTS) {
    const recipients = parseRecipients(env.SMTP_ALLOWED_RECIPIENTS)
    if (!recipients) {
      throw new SmtpConfigError("SMTP_ALLOWED_RECIPIENTS", "must contain comma-separated email addresses")
    }
    allowedRecipients = new Set(recipients.map((recipient) => recipient.toLowerCase()))
  }

  let allowedRecipientDomains: ReadonlySet<string> | undefined
  if (env.SMTP_ALLOWED_RECIPIENT_DOMAINS) {
    const value = env.SMTP_ALLOWED_RECIPIENT_DOMAINS
    const domains = value.split(",").map((domain) => domain.trim().toLowerCase())
    if (/[\r\n]/.test(value) || domains.some((domain) =>
      domain.length > 253 || !domain.includes(".") || !hostname.test(domain) || isIP(domain)
    )) {
      throw new SmtpConfigError("SMTP_ALLOWED_RECIPIENT_DOMAINS", "must contain comma-separated DNS domains")
    }
    allowedRecipientDomains = new Set(domains)
  }

  return { host, port, user, password, from, wholesaleFrom, replyTo, allowedRecipients, allowedRecipientDomains }
}

export function createSmtpMessageId(reference: string, from: string): string {
  const hash = createHash("sha256").update(reference).digest("hex")
  const domain = from.slice(from.lastIndexOf("@") + 1).toLowerCase()
  return `<${hash}@${domain}>`
}

const connectionFailures = new Set(["ECONNREFUSED", "EAI_AGAIN", "ENOTFOUND", "ENETUNREACH", "EHOSTUNREACH"])
const certificateFailures = new Set([
  "CERT_HAS_EXPIRED",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "ERR_TLS_CERT_ALTNAME_INVALID",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_GET_ISSUER_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
])
const setupTimeouts = new Set(["CONNECT_TIMEOUT", "GREETING_TIMEOUT", "UPGRADE_TIMEOUT"])

function classifySmtpError(error: unknown): SmtpDeliveryError {
  if (!error || typeof error !== "object") return new SmtpDeliveryError("smtp_outcome_unknown")

  const { responseCode, code, originalCode, command, timeoutType } = error as {
    responseCode?: number
    code?: string
    originalCode?: string
    command?: string
    timeoutType?: string
  }

  if (typeof responseCode === "number") {
    if (responseCode >= 400 && responseCode < 500) return new SmtpDeliveryError("smtp_deferred")
    if (responseCode >= 500 && responseCode < 600) {
      if (code === "EAUTH") return new SmtpDeliveryError("smtp_auth_failed")
      if (code === "ETLS") return new SmtpDeliveryError("smtp_tls_failed")
      return new SmtpDeliveryError("smtp_rejected")
    }
  }

  if (code === "EAUTH") return new SmtpDeliveryError("smtp_auth_failed")
  if (code === "EENVELOPE" && command === "API") return new SmtpDeliveryError("invalid_message")

  const networkCode = originalCode ?? code ?? ""
  if (certificateFailures.has(networkCode)) return new SmtpDeliveryError("smtp_tls_failed")
  if (code === "EDNS" || connectionFailures.has(networkCode) || (timeoutType && setupTimeouts.has(timeoutType))) {
    return new SmtpDeliveryError("smtp_unavailable")
  }

  // Nodemailer labels generic socket disconnects with CONN even during DATA
  // and reports an abort without the SMTP phase. The server may have accepted.
  return new SmtpDeliveryError("smtp_outcome_unknown")
}

export function createSmtpSender(config: SmtpConfig): (message: SmtpMessage) => Promise<string> {
  const secure = config.port === 465
  const transporter = createTransport({
    host: config.host,
    port: config.port,
    secure,
    requireTLS: !secure,
    forceAuth: true,
    tls: { servername: config.host, minVersion: "TLSv1.2", rejectUnauthorized: true },
    auth: { user: config.user, pass: config.password },
    dnsTimeout: 5_000,
    connectionTimeout: 8_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
    disableFileAccess: true,
    disableUrlAccess: true,
    logger: false,
    debug: false,
  })

  return async (message) => {
    const recipients = parseRecipients(message.to)
    const replyTo = message.replyTo ?? config.replyTo
    const from = message.audience === "wholesale" ? config.wholesaleFrom ?? config.from : config.from
    if (
      !recipients ||
      (replyTo !== undefined && !email.safeParse(replyTo).success) ||
      typeof message.subject !== "string" || !message.subject.trim() || /[\r\n]/.test(message.subject) ||
      typeof message.text !== "string" ||
      (message.html !== undefined && typeof message.html !== "string") ||
      (!message.text.trim() && !message.html?.trim())
    ) {
      throw new SmtpDeliveryError("invalid_message")
    }

    const { allowedRecipients, allowedRecipientDomains } = config
    if ((allowedRecipients || allowedRecipientDomains) && recipients.some((recipient) => {
      const address = recipient.toLowerCase()
      const domain = address.slice(address.lastIndexOf("@") + 1)
      return !allowedRecipients?.has(address) && !allowedRecipientDomains?.has(domain)
    })) {
      throw new SmtpDeliveryError("recipient_not_allowed")
    }

    const messageId = message.messageId ?? createSmtpMessageId(randomUUID(), from)
    if (!messageIdPattern.test(messageId)) throw new SmtpDeliveryError("invalid_message")

    const attachments = decodeAttachments(message.attachments)

    const mail = {
      envelope: { from, to: recipients },
      from,
      to: recipients,
      replyTo,
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(attachments ? { attachments } : {}),
      messageId,
      signal: AbortSignal.timeout(20_000),
    }
    try {
      const result = await transporter.sendMail(mail)

      // SMTP can accept DATA for only a subset of RCPTs. Replaying the complete
      // message can duplicate a delivery to accepted recipients.
      if (result.rejected.length) throw new SmtpDeliveryError("smtp_partial_delivery")
      if (!result.accepted.length) throw new SmtpDeliveryError("smtp_outcome_unknown")

      return messageId
    } catch (error) {
      throw error instanceof SmtpDeliveryError ? error : classifySmtpError(error)
    }
  }
}

let sendConfiguredEmail: ReturnType<typeof createSmtpSender> | undefined

export async function sendSmtpEmail(message: SmtpMessage): Promise<string> {
  if (!sendConfiguredEmail) {
    const config = readSmtpConfig()
    if (!config) throw new SmtpDeliveryError("smtp_disabled")

    sendConfiguredEmail = createSmtpSender(config)
  }

  return sendConfiguredEmail(message)
}
