import { createTransport } from "nodemailer"
import { SmtpNotificationProvider } from "../../modules/notification-smtp/service"
import {
  createSmtpMessageId,
  createSmtpSender,
  getSmtpDeliveryError,
  readSmtpConfig,
  sendSmtpEmail,
  SmtpConfigError,
  SmtpDeliveryError,
} from "../smtp"

jest.mock("nodemailer", () => ({ createTransport: jest.fn() }))

const smtpEnv = {
  SMTP_ENABLED: "true",
  SMTP_HOST: "mail.example.test",
  SMTP_USER: "service@example.test",
  SMTP_PASSWORD: " sample-password ",
  SMTP_FROM: "orders@example.test",
  SMTP_REPLY_TO: "support@example.test",
  SMTP_ALLOWED_RECIPIENTS: "Buyer@example.test, Staff@example.test",
}

const sampleMessage = {
  to: "buyer@example.test",
  subject: "Order confirmation",
  text: "Your order was received.",
}

const sendMail = jest.fn()

beforeEach(() => {
  jest.mocked(createTransport).mockReset()
  jest.mocked(createTransport).mockReturnValue({ sendMail } as never)
  sendMail.mockReset().mockResolvedValue({ accepted: [sampleMessage.to], rejected: [] })
})

describe("SMTP configuration", () => {
  it("leaves SMTP disabled by default even with partial settings", async () => {
    expect(readSmtpConfig({ SMTP_HOST: "mail.example.test" })).toBeUndefined()
    const previous = process.env
    process.env = { ...previous, SMTP_ENABLED: "false" }

    try {
      await expect(sendSmtpEmail(sampleMessage)).rejects.toMatchObject({
        kind: "permanent",
        code: "smtp_disabled",
      })
      expect(createTransport).not.toHaveBeenCalled()
    } finally {
      process.env = previous
    }
  })

  it("loads a default secure port and normalizes the staging allowlist", () => {
    expect(readSmtpConfig(smtpEnv)).toMatchObject({
      port: 465,
      password: smtpEnv.SMTP_PASSWORD,
      allowedRecipients: new Set(["buyer@example.test", "staff@example.test"]),
    })
  })

  it.each([
    ["SMTP_HOST", undefined],
    ["SMTP_HOST", "https://mail.example.test"],
    ["SMTP_PORT", "587.0"],
    ["SMTP_PORT", "65536"],
    ["SMTP_USER", " "],
    ["SMTP_PASSWORD", ""],
    ["SMTP_FROM", "service@example.test,other@example.test"],
    ["SMTP_WHOLESALE_FROM", "wholesale@example.test,other@example.test"],
    ["SMTP_REPLY_TO", "unsafe reply address"],
    ["SMTP_ALLOWED_RECIPIENTS", "buyer@example.test,*@example.test"],
    ["SMTP_ALLOWED_RECIPIENTS", "   "],
    ["SMTP_ALLOWED_RECIPIENT_DOMAINS", "*.example.test"],
    ["SMTP_ALLOWED_RECIPIENT_DOMAINS", "example.test,"],
    ["SMTP_ALLOWED_RECIPIENT_DOMAINS", "127.0.0.1"],
    ["SMTP_ALLOWED_RECIPIENT_DOMAINS", "example.test\n,other.test"],
  ])("rejects invalid %s when SMTP is enabled", (setting, value) => {
    const read = () => readSmtpConfig({ ...smtpEnv, [setting]: value })
    expect(read).toThrow(SmtpConfigError)
    expect(read).toThrow(setting)
  })
})

describe("SMTP sender", () => {
  it.each([
    [465, true, false],
    [587, false, true],
  ])("requires verified TLS on port %d", (port, secure, requireTLS) => {
    const config = readSmtpConfig({ ...smtpEnv, SMTP_PORT: String(port) })!
    createSmtpSender(config)

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      port,
      secure,
      requireTLS,
      forceAuth: true,
      auth: { user: smtpEnv.SMTP_USER, pass: smtpEnv.SMTP_PASSWORD },
      tls: {
        servername: smtpEnv.SMTP_HOST,
        rejectUnauthorized: true,
        minVersion: "TLSv1.2",
      },
      logger: false,
      debug: false,
      connectionTimeout: 8_000,
      socketTimeout: 10_000,
    }))
  })

  it("keeps the fixed Message-ID and checks each mailbox case-insensitively", async () => {
    const config = readSmtpConfig(smtpEnv)!
    const send = createSmtpSender(config)
    const messageId = createSmtpMessageId("order-placed:order_1", config.from)
    const to = ["BUYER@example.test", "staff@example.test"]

    await expect(send({ ...sampleMessage, messageId, to: to.join(", ") })).resolves.toBe(messageId)
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      ...sampleMessage,
      to,
      from: smtpEnv.SMTP_FROM,
      replyTo: smtpEnv.SMTP_REPLY_TO,
      envelope: { from: smtpEnv.SMTP_FROM, to },
      messageId,
      signal: expect.any(AbortSignal),
    }))
  })

  it.each([
    ["wholesale", "wholesale@example.test", "wholesale@example.test"],
    ["retail", "wholesale@example.test", "orders@example.test"],
    [undefined, "wholesale@example.test", "orders@example.test"],
    ["wholesale", undefined, "orders@example.test"],
    ["wholesale", " ", "orders@example.test"],
  ] as const)("sends %s mail with wholesale sender %s from %s", async (audience, wholesaleFrom, from) => {
    const send = createSmtpSender(readSmtpConfig({ ...smtpEnv, SMTP_WHOLESALE_FROM: wholesaleFrom })!)
    await send({ ...sampleMessage, audience })

    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from,
      envelope: { from, to: [sampleMessage.to] },
    }))
  })

  it("allows exact domains alongside individual addresses and rejects mixed recipient lists", async () => {
    const send = createSmtpSender(readSmtpConfig({
      ...smtpEnv,
      SMTP_ALLOWED_RECIPIENT_DOMAINS: " Example.ORG ",
    })!)

    await expect(send({ ...sampleMessage, to: "test+alias@EXAMPLE.ORG, staff@example.test" }))
      .resolves.toBeDefined()
    sendMail.mockClear()

    for (const to of ["test@sub.example.org", "test@example.org.evil", "test@example.org, test@evil.org"]) {
      await expect(send({ ...sampleMessage, to })).rejects.toMatchObject({ code: "recipient_not_allowed" })
    }
    expect(sendMail).not.toHaveBeenCalled()
  })

  it.each([
    ["buyer@example.test, outside@example.test", "recipient_not_allowed"],
    ["buyer+alias@example.test", "recipient_not_allowed"],
    ["buyer@example.test.evil", "recipient_not_allowed"],
    ["buyer@example.test\r\nBcc: outside@example.test", "invalid_message"],
  ])("rejects %s before opening a send", async (to, code) => {
    const send = createSmtpSender(readSmtpConfig(smtpEnv)!)
    await expect(send({ ...sampleMessage, to })).rejects.toMatchObject({ kind: "permanent", code })
    expect(sendMail).not.toHaveBeenCalled()
  })

  it.each([
    [{ responseCode: 451, command: "DATA" }, "transient", "smtp_deferred"],
    [{ responseCode: 550, command: "RCPT TO" }, "permanent", "smtp_rejected"],
    [{ responseCode: 535, code: "EAUTH" }, "permanent", "smtp_auth_failed"],
    [{ code: "ESOCKET", originalCode: "ERR_TLS_CERT_ALTNAME_INVALID" }, "permanent", "smtp_tls_failed"],
    [{ code: "ESOCKET", originalCode: "ECONNREFUSED" }, "transient", "smtp_unavailable"],
    [{ code: "ETIMEDOUT", timeoutType: "GREETING_TIMEOUT" }, "transient", "smtp_unavailable"],
    [{ code: "ETIMEDOUT", timeoutType: "SOCKET_TIMEOUT" }, "ambiguous", "smtp_outcome_unknown"],
    [{ code: "EABORT" }, "ambiguous", "smtp_outcome_unknown"],
    [{ code: "ESOCKET", originalCode: "ECONNRESET", command: "CONN" }, "ambiguous", "smtp_outcome_unknown"],
  ])("classifies %j without retaining private SMTP errors", async (details, kind, code) => {
    const send = createSmtpSender(readSmtpConfig(smtpEnv)!)
    const rawError = Object.assign(new Error("Raw SMTP response for buyer@example.test"), details)
    sendMail.mockRejectedValue(rawError)

    const error = await send(sampleMessage).catch((failure: unknown) => failure)
    expect(error).toBeInstanceOf(SmtpDeliveryError)
    expect(error).toMatchObject({ kind, code })
    expect(error).toHaveProperty("message", `SMTP delivery failed (${code})`)
    expect(error).not.toHaveProperty("cause")
  })

  it("marks partial acceptance as ambiguous", async () => {
    const send = createSmtpSender(readSmtpConfig(smtpEnv)!)
    sendMail.mockResolvedValue({
      accepted: ["buyer@example.test"],
      rejected: ["staff@example.test"],
    })

    await expect(send({ ...sampleMessage, to: "buyer@example.test,staff@example.test" })).rejects.toMatchObject({
      kind: "ambiguous",
      code: "smtp_partial_delivery",
    })
  })

  it("recovers a provider code through Medusa's notification error wrapper", () => {
    const error = getSmtpDeliveryError(
      new Error("Failed to send notification with id noti_123:\nSMTP delivery failed (smtp_deferred)"),
    )
    expect(error).toMatchObject({ kind: "transient", code: "smtp_deferred" })

    expect(getSmtpDeliveryError(new Error("SMTP response for SMTP delivery failed (smtp_deferred)"))).toBeUndefined()
    expect(getSmtpDeliveryError(new Error(
      "Failed to send notification with id noti_123:\nSMTP delivery failed (unknown_code)",
    ))).toBeUndefined()
  })
})

describe("SMTP notification provider", () => {
  it.each([
    ["Wholesale Application Approved", "wholesale@example.test"],
    ["Placed Order", "orders@example.test"],
  ])("picks the sender for %s", async (template, from) => {
    const previous = process.env
    process.env = { ...previous, ...smtpEnv, SMTP_WHOLESALE_FROM: "wholesale@example.test" }

    try {
      await new SmtpNotificationProvider().send({
        channel: "email",
        template,
        to: sampleMessage.to,
        content: { subject: sampleMessage.subject, text: sampleMessage.text },
      })
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ from }))
    } finally {
      process.env = previous
    }
  })

  it("sends decoded Medusa content with an opaque stable Message-ID", async () => {
    const previous = process.env
    process.env = { ...previous, ...smtpEnv }

    try {
      const provider = new SmtpNotificationProvider()
      const reference = "notification:order_123"
      const messageId = createSmtpMessageId(reference, smtpEnv.SMTP_FROM)
      const html = "<p>Your order was received.</p>"
      const reply = await provider.send({
        channel: "email",
        template: "order-placed",
        to: sampleMessage.to,
        idempotency_key: reference,
        provider_data: { reply_to: "inquirer@example.test" },
        content: { subject: sampleMessage.subject, text: sampleMessage.text, html },
      })

      expect(reply).toEqual({ id: messageId })
      expect(messageId).toMatch(/^<[a-f0-9]{64}@example\.test>$/)
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
        to: [sampleMessage.to],
        subject: sampleMessage.subject,
        text: sampleMessage.text,
        html,
        replyTo: "inquirer@example.test",
        messageId,
      }))
    } finally {
      process.env = previous
    }
  })
  it.each([
    [{ responseCode: 550 }, "permanent"],
    [{ code: "EABORT" }, "ambiguous"],
    [{ responseCode: 451 }, undefined],
  ])("records only terminal failure classifications from %j on the notification", async (details, terminal) => {
    const previous = process.env
    process.env = { ...previous, ...smtpEnv }
    const providerData: Record<string, unknown> = {}
    sendMail.mockRejectedValue(Object.assign(new Error("Private recipient or server response"), details))

    try {
      const provider = new SmtpNotificationProvider()
      await expect(provider.send({
        channel: "email",
        template: "order-placed",
        to: sampleMessage.to,
        provider_data: providerData,
        content: { subject: sampleMessage.subject, text: sampleMessage.text },
      })).rejects.toBeInstanceOf(SmtpDeliveryError)

      expect(providerData).toEqual(terminal ? { email_terminal: terminal } : {})
    } finally {
      process.env = previous
    }
  })

  it("forwards validated in-memory PDF attachments to nodemailer", async () => {
    const previous = process.env
    process.env = { ...previous, ...smtpEnv }

    try {
      const pdfBytes = Buffer.from("%PDF-1.4 wholesale invoice", "utf8")
      await new SmtpNotificationProvider().send({
        channel: "email",
        template: "Wholesale Order Placed",
        to: sampleMessage.to,
        content: { subject: sampleMessage.subject, text: sampleMessage.text },
        attachments: [
          {
            filename: "invoice-GR-1042.pdf",
            content: pdfBytes.toString("base64"),
            content_type: "application/pdf",
          },
        ],
      })

      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          attachments: [
            {
              filename: "invoice-GR-1042.pdf",
              content: pdfBytes,
              contentType: "application/pdf",
            },
          ],
        }),
      )
    } finally {
      process.env = previous
    }
  })

  it.each([
    [{ filename: "invoice.txt", content: Buffer.from("x").toString("base64"), content_type: "text/plain" }],
    [{ filename: "../escape.pdf", content: Buffer.from("x").toString("base64"), content_type: "application/pdf" }],
  ])("rejects unsupported or unsafe attachment %j", async (attachment) => {
    const previous = process.env
    process.env = { ...previous, ...smtpEnv }

    try {
      await expect(
        new SmtpNotificationProvider().send({
          channel: "email",
          template: "Wholesale Order Placed",
          to: sampleMessage.to,
          content: { subject: sampleMessage.subject, text: sampleMessage.text },
          attachments: [attachment],
        }),
      ).rejects.toMatchObject({ kind: "permanent", code: "invalid_message" })
      expect(sendMail).not.toHaveBeenCalled()
    } finally {
      process.env = previous
    }
  })
})
