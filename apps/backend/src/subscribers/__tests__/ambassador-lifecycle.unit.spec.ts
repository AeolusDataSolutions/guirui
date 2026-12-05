import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, createMedusaContainer } from "@medusajs/framework/utils"
import { dispatchServiceEmail, isEmailDelivery } from "../../email/dispatch"
import { AMBASSADOR_MODULE } from "../../modules/ambassador"
import { AmbassadorEvents } from "../../utils/ambassador-events"
import decisionHandler, { config as decisionConfig } from "../ambassador-application-decision"
import createdHandler, { config as createdConfig } from "../ambassador-created"
import statusLinkHandler, { config as statusLinkConfig } from "../ambassador-status-link"

jest.mock("../../email/dispatch", () => ({
  isEmailDelivery: jest.fn(),
  dispatchServiceEmail: jest.fn().mockResolvedValue(true),
}))

beforeEach(() => {
  jest.mocked(dispatchServiceEmail).mockClear()
  jest.mocked(isEmailDelivery).mockReset().mockResolvedValue(true)
})

const setup = (service: Record<string, unknown>) => {
  const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() }
  const container = createMedusaContainer()
  container.register({
    [AMBASSADOR_MODULE]: asValue(service),
    [ContainerRegistrationKeys.LOGGER]: asValue(logger),
  })
  return { container, logger }
}

describe("ambassador application decision subscriber", () => {
  const application = { id: "ambapp_1", name: "Mei Qi", email: "mei@example.com", country: "US", status: "invited" }

  it("listens to invited, declined, and delivery events", () => {
    expect(decisionConfig.event).toEqual([
      AmbassadorEvents.ApplicationInvited,
      AmbassadorEvents.ApplicationDeclined,
      "guirui.email.ambassador-application-decision",
    ])
  })

  it("sends nothing when delivery gate is closed", async () => {
    jest.mocked(isEmailDelivery).mockResolvedValue(false)
    const listAmbassadorApplications = jest.fn()
    const { container } = setup({ listAmbassadorApplications })
    await decisionHandler({
      event: { name: AmbassadorEvents.ApplicationInvited, data: { id: "ambapp_1" } },
      container,
    } as never)
    expect(isEmailDelivery).toHaveBeenCalledWith(
      expect.anything(),
      "guirui.email.ambassador-application-decision",
      { id: "ambapp_1", decision: "invited" },
    )
    expect(listAmbassadorApplications).not.toHaveBeenCalled()
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("dispatches invitation email on invited delivery event", async () => {
    const { container } = setup({
      listAmbassadorApplications: jest.fn().mockResolvedValue([application]),
    })
    await decisionHandler({
      event: { name: "guirui.email.ambassador-application-decision", data: { id: "ambapp_1", decision: "invited" } },
      container,
    } as never)
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        metricName: "Ambassador Application Invited",
        profile: { email: "mei@example.com", first_name: "Mei" },
        uniqueId: "ambassador-application-invited-ambapp_1",
      }),
      container,
    )
  })

  it("dispatches declined email on declined delivery event", async () => {
    const { container } = setup({
      listAmbassadorApplications: jest.fn().mockResolvedValue([{ ...application, status: "declined" }]),
    })
    await decisionHandler({
      event: { name: "guirui.email.ambassador-application-decision", data: { id: "ambapp_1", decision: "declined" } },
      container,
    } as never)
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        metricName: "Ambassador Application Declined",
        uniqueId: "ambassador-application-declined-ambapp_1",
      }),
      container,
    )
  })

  it("skips when application is missing or status changed before delivery", async () => {
    const missing = setup({ listAmbassadorApplications: jest.fn().mockResolvedValue([]) })
    await decisionHandler({
      event: { name: "guirui.email.ambassador-application-decision", data: { id: "ambapp_1", decision: "invited" } },
      container: missing.container,
    } as never)
    expect(missing.logger.warn).toHaveBeenCalledTimes(1)
    expect(dispatchServiceEmail).not.toHaveBeenCalled()

    const stale = setup({ listAmbassadorApplications: jest.fn().mockResolvedValue([{ ...application, status: "declined" }]) })
    await decisionHandler({
      event: { name: "guirui.email.ambassador-application-decision", data: { id: "ambapp_1", decision: "invited" } },
      container: stale.container,
    } as never)
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("rethrows delivery errors for worker retry", async () => {
    jest.mocked(dispatchServiceEmail).mockRejectedValueOnce(new Error("smtp down"))
    const { container } = setup({
      listAmbassadorApplications: jest.fn().mockResolvedValue([application]),
    })
    await expect(
      decisionHandler({
        event: { name: "guirui.email.ambassador-application-decision", data: { id: "ambapp_1", decision: "invited" } },
        container,
      } as never),
    ).rejects.toThrow("smtp down")
  })
})

describe("ambassador created subscriber", () => {
  const ambassador = { id: "amb_1", name: "Mei Qi", email: "mei@example.com", country: "CA", code: "MEIQI15", status: "active" }

  it("listens to ambassador.created and its delivery event", () => {
    expect(createdConfig.event).toEqual([AmbassadorEvents.Created, "guirui.email.ambassador-created"])
  })

  it("sends nothing when delivery gate is closed", async () => {
    jest.mocked(isEmailDelivery).mockResolvedValue(false)
    const listAmbassadors = jest.fn()
    const { container } = setup({ listAmbassadors })
    await createdHandler({ event: { name: AmbassadorEvents.Created, data: { id: "amb_1" } }, container } as never)
    expect(listAmbassadors).not.toHaveBeenCalled()
    expect(dispatchServiceEmail).not.toHaveBeenCalled()
  })

  it("dispatches welcome email for an active ambassador", async () => {
    const { container } = setup({ listAmbassadors: jest.fn().mockResolvedValue([ambassador]) })
    await createdHandler({ event: { name: "guirui.email.ambassador-created", data: { id: "amb_1" } }, container } as never)
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        metricName: "Ambassador Welcome",
        profile: { email: "mei@example.com", first_name: "Mei" },
        uniqueId: "ambassador-welcome-amb_1",
      }),
      container,
    )
  })

  it("skips ended or missing ambassadors and rethrows delivery errors", async () => {
    const missing = setup({ listAmbassadors: jest.fn().mockResolvedValue([]) })
    await createdHandler({ event: { name: "guirui.email.ambassador-created", data: { id: "amb_1" } }, container: missing.container } as never)
    expect(missing.logger.warn).toHaveBeenCalledTimes(1)
    expect(dispatchServiceEmail).not.toHaveBeenCalled()

    const ended = setup({ listAmbassadors: jest.fn().mockResolvedValue([{ ...ambassador, status: "ended" }]) })
    await createdHandler({ event: { name: "guirui.email.ambassador-created", data: { id: "amb_1" } }, container: ended.container } as never)
    expect(dispatchServiceEmail).not.toHaveBeenCalled()

    jest.mocked(dispatchServiceEmail).mockRejectedValueOnce(new Error("smtp down"))
    const active = setup({ listAmbassadors: jest.fn().mockResolvedValue([ambassador]) })
    await expect(
      createdHandler({ event: { name: "guirui.email.ambassador-created", data: { id: "amb_1" } }, container: active.container } as never),
    ).rejects.toThrow("smtp down")
  })
})

describe("ambassador status link subscriber", () => {
  const ambassador = { id: "amb_1", name: "Mei Qi", email: "mei@example.com", country: "US" }

  it("listens to status_link_requested and its delivery event", () => {
    expect(statusLinkConfig.event).toEqual([
      AmbassadorEvents.StatusLinkRequested,
      "guirui.email.ambassador-status-link",
    ])
  })

  it("dispatches the status link email when delivery gate is open", async () => {
    const { container } = setup({ listAmbassadors: jest.fn().mockResolvedValue([ambassador]) })
    await statusLinkHandler({
      event: {
        name: "guirui.email.ambassador-status-link",
        data: { id: "amb_1", requestId: "req_1" },
      },
      container,
    } as never)
    expect(dispatchServiceEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        metricName: "Ambassador Status Link",
        profile: { email: "mei@example.com", first_name: "Mei" },
        uniqueId: "ambassador-status-link-amb_1-req_1",
      }),
      container,
    )
  })
})
