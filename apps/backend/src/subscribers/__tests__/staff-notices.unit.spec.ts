import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, createMedusaContainer } from "@medusajs/framework/utils"
import { AMBASSADOR_MODULE } from "../../modules/ambassador"
import { PARTNERSHIP_MODULE } from "../../modules/partnership"
import { dispatchServiceEmail, isEmailDelivery } from "../../email/dispatch"
import ambassadorNotice, { config as ambassadorConfig } from "../ambassador-application-notice"
import partnershipNotice, { config as partnershipConfig } from "../partnership-inquiry-notice"

jest.mock("../../email/dispatch", () => ({
  isEmailDelivery: jest.fn(),
  dispatchServiceEmail: jest.fn().mockResolvedValue(true),
}))

const saved = { ...process.env }
beforeEach(() => {
  jest.mocked(dispatchServiceEmail).mockClear()
  jest.mocked(isEmailDelivery).mockReset().mockResolvedValue(true)
  process.env = { ...saved }
  delete process.env.PARTNERSHIP_NOTIFY_EMAIL
  delete process.env.AMBASSADOR_NOTIFY_EMAIL
})
afterAll(() => {
  process.env = saved
})

const setup = (registrations: Record<string, unknown>) => {
  const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() }
  const container = createMedusaContainer()
  container.register({
    ...Object.fromEntries(Object.entries(registrations).map(([k, v]) => [k, asValue(v)])),
    [ContainerRegistrationKeys.LOGGER]: asValue(logger),
  })
  return { container, logger }
}

const run = (handler: (args: never) => Promise<void>, container: unknown, id: string) =>
  handler({ event: { name: "guirui.email.x", data: { id } }, container } as never)

describe("partnership inquiry notice", () => {
  const inquiry = { id: "pinq_1", name: "Mei", email: "mei@example.com", organization: "Run Club", partnership_types: ["sampling"] }

  it("listens to the submitted event and its delivery event", () => {
    expect(partnershipConfig.event).toEqual(["partnership_inquiry.submitted", "guirui.email.partnership-inquiry"])
  })

  it("sends nothing while the delivery gate is closed (SMTP disabled or first hop)", async () => {
    jest.mocked(isEmailDelivery).mockResolvedValue(false)
    const listPartnershipInquiries = jest.fn()
    const { container } = setup({ [PARTNERSHIP_MODULE]: { listPartnershipInquiries } })
    await run(partnershipNotice, container, "pinq_1")
    expect(listPartnershipInquiries).not.toHaveBeenCalled()
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("confirms receipt to the inquirer with no reply-to", async () => {
    const { container } = setup({ [PARTNERSHIP_MODULE]: { listPartnershipInquiries: jest.fn().mockResolvedValue([inquiry]) } })
    await run(partnershipNotice, container, "pinq_1")
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        metricName: "Partnership Inquiry Received",
        profile: expect.objectContaining({ email: "mei@example.com", first_name: "Mei" }),
        uniqueId: "partnership-inquiry-received-pinq_1",
      }),
      container,
    )
  })

  it("still sends the staff notice when the confirmation fails, and rethrows", async () => {
    jest.mocked(dispatchServiceEmail).mockRejectedValueOnce(new Error("smtp down"))
    const { container } = setup({ [PARTNERSHIP_MODULE]: { listPartnershipInquiries: jest.fn().mockResolvedValue([inquiry]) } })
    await expect(run(partnershipNotice, container, "pinq_1")).rejects.toThrow("smtp down")
    expect(dispatchServiceEmail).toHaveBeenCalledTimes(2)
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({ metricName: "Partnership Inquiry" }),
      container,
      "mei@example.com",
    )
  })

  it("dispatches to the default address with reply-to the inquirer", async () => {
    const { container } = setup({ [PARTNERSHIP_MODULE]: { listPartnershipInquiries: jest.fn().mockResolvedValue([inquiry]) } })
    await run(partnershipNotice, container, "pinq_1")
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        metricName: "Partnership Inquiry",
        profile: { email: "hello@guiruimatcha.com" },
        uniqueId: "partnership-inquiry-pinq_1",
      }),
      container,
      "mei@example.com",
    )
  })

  it("uses PARTNERSHIP_NOTIFY_EMAIL when set", async () => {
    process.env.PARTNERSHIP_NOTIFY_EMAIL = "partners@example.com"
    const { container } = setup({ [PARTNERSHIP_MODULE]: { listPartnershipInquiries: jest.fn().mockResolvedValue([inquiry]) } })
    await run(partnershipNotice, container, "pinq_1")
    const notice = jest.mocked(dispatchServiceEmail).mock.calls
      .map(([payload]) => payload)
      .find((payload) => payload.metricName === "Partnership Inquiry")
    expect(notice?.profile.email).toBe("partners@example.com")
  })

  it("warns and sends nothing when the inquiry is gone", async () => {
    const { container, logger } = setup({ [PARTNERSHIP_MODULE]: { listPartnershipInquiries: jest.fn().mockResolvedValue([]) } })
    await run(partnershipNotice, container, "pinq_1")
    expect(logger.warn).toHaveBeenCalledTimes(1)
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("rethrows a delivery failure so the event is retried", async () => {
    jest.mocked(dispatchServiceEmail).mockRejectedValueOnce(new Error("smtp down"))
    const { container } = setup({ [PARTNERSHIP_MODULE]: { listPartnershipInquiries: jest.fn().mockResolvedValue([inquiry]) } })
    await expect(run(partnershipNotice, container, "pinq_1")).rejects.toThrow("smtp down")
  })
})

describe("ambassador application notice", () => {
  const application = { id: "amba_1", name: "Mei Qi", email: "meiqi@example.com", country: "US", where_you_share: "IG" }

  it("listens to the submitted event and its delivery event", () => {
    expect(ambassadorConfig.event).toEqual(["ambassador_application.submitted", "guirui.email.ambassador-application"])
  })

  it("sends nothing while the delivery gate is closed", async () => {
    jest.mocked(isEmailDelivery).mockResolvedValue(false)
    const listAmbassadorApplications = jest.fn()
    const { container } = setup({ [AMBASSADOR_MODULE]: { listAmbassadorApplications } })
    await run(ambassadorNotice, container, "amba_1")
    expect(listAmbassadorApplications).not.toHaveBeenCalled()
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("confirms receipt to the applicant with no reply-to", async () => {
    const { container } = setup({ [AMBASSADOR_MODULE]: { listAmbassadorApplications: jest.fn().mockResolvedValue([application]) } })
    await run(ambassadorNotice, container, "amba_1")
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        metricName: "Ambassador Application Received",
        profile: expect.objectContaining({ email: "meiqi@example.com", first_name: "Mei" }),
        uniqueId: "ambassador-application-received-amba_1",
      }),
      container,
    )
  })

  it("still sends the staff notice when the confirmation fails, and rethrows", async () => {
    jest.mocked(dispatchServiceEmail).mockRejectedValueOnce(new Error("smtp down"))
    const { container } = setup({ [AMBASSADOR_MODULE]: { listAmbassadorApplications: jest.fn().mockResolvedValue([application]) } })
    await expect(run(ambassadorNotice, container, "amba_1")).rejects.toThrow("smtp down")
    expect(dispatchServiceEmail).toHaveBeenCalledTimes(2)
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({ metricName: "Ambassador Application" }),
      container,
      "meiqi@example.com",
    )
  })

  it("dispatches with the right uniqueId, recipient and reply-to", async () => {
    process.env.AMBASSADOR_NOTIFY_EMAIL = "amb@example.com"
    const { container } = setup({ [AMBASSADOR_MODULE]: { listAmbassadorApplications: jest.fn().mockResolvedValue([application]) } })
    await run(ambassadorNotice, container, "amba_1")
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        metricName: "Ambassador Application",
        profile: { email: "amb@example.com" },
        uniqueId: "ambassador-application-amba_1",
      }),
      container,
      "meiqi@example.com",
    )
  })

  it("warns and sends nothing when the application is gone", async () => {
    const { container, logger } = setup({ [AMBASSADOR_MODULE]: { listAmbassadorApplications: jest.fn().mockResolvedValue([]) } })
    await run(ambassadorNotice, container, "amba_1")
    expect(logger.warn).toHaveBeenCalledTimes(1)
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })
})
