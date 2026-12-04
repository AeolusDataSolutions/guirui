import { Modules } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../dispatch"
import { SmtpDeliveryError } from "../smtp"

const sample = {
  metricName: "Wholesale Application Received",
  profile: { email: "buyer@example.com" },
  properties: {},
  uniqueId: "wholesale-application-received-company_1",
}

const createNotifications = jest.fn()
const listNotifications = jest.fn()
const emit = jest.fn()
const logger = { error: jest.fn(), warn: jest.fn() }
const resolve = (key: string) => {
  if (key === Modules.NOTIFICATION) return { createNotifications, listNotifications }
  if (key === Modules.LOCKING) return { execute: async (_key: string, run: () => Promise<unknown>) => run() }
  if (key === Modules.EVENT_BUS) return { emit }
  return logger
}
const container = { resolve } as never

beforeEach(() => {
  jest.clearAllMocks()
  listNotifications.mockReset().mockResolvedValue([])
  createNotifications.mockReset().mockResolvedValue({ id: "noti_1" })
  jest.replaceProperty(process, "env", { ...process.env, SMTP_ENABLED: "true" })
})
afterEach(() => jest.restoreAllMocks())

it("queues references and retry options, then handles the delivery event in place", async () => {
  const source = "wholesale.application_submitted"
  const delivery = "guirui.email.wholesale-application"
  const references = { id: "company_1" }
  const args = { event: { name: source, data: { ...references, privateNote: "staff only" } }, container, pluginOptions: {} }
  expect(await isEmailDelivery(args, delivery, references)).toBe(false)
  expect(emit).toHaveBeenCalledWith(expect.objectContaining({ name: delivery, data: references }), expect.objectContaining({ attempts: 4 }))

  expect(await isEmailDelivery({ ...args, event: { name: delivery, data: references } }, delivery, references)).toBe(true)
  expect(emit).toHaveBeenCalledTimes(1)
})

it("passes rendered content without putting it in stored template data", async () => {
  await expect(dispatchServiceEmail(sample, container)).resolves.toBe(true)
  const submitted = createNotifications.mock.calls[0][0]
  expect(submitted.content.subject).toBe("We received your wholesale application")
  expect(submitted).not.toHaveProperty("data")
  expect(submitted.idempotency_key).toBe(submitted.resource_id)
})

it.each([
  { status: "success" },
  { status: "pending" },
  { status: "failure", provider_data: { email_terminal: "ambiguous" } },
])("does not resend a reconciled or uncertain message (%o)", async (previous) => {
  listNotifications.mockResolvedValue([previous])
  await dispatchServiceEmail(sample, container)
  expect(createNotifications).not.toHaveBeenCalled()
})

it("propagates a sanitized transient rejection so the email event retries", async () => {
  createNotifications.mockRejectedValue(new SmtpDeliveryError("smtp_deferred"))
  await expect(dispatchServiceEmail(sample, container)).rejects.toThrow("Retryable delivery failure")
  expect(logger.error).not.toHaveBeenCalled()
})

it("does not retry a permanent or ambiguous transport failure", async () => {
  createNotifications.mockRejectedValue(new SmtpDeliveryError("smtp_outcome_unknown"))
  await expect(dispatchServiceEmail(sample, container)).resolves.toBe(false)
  expect(logger.error).toHaveBeenCalledWith(expect.stringContaining("ambiguous delivery failure"))
  expect(logger.error.mock.calls[0][0]).not.toContain(sample.profile.email)
})
