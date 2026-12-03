import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import { placeWholesaleOrder, buildWholesaleWorld, type WholesaleWorld } from "../../utils/wholesale-world"
import { dispatchServiceEmail } from "../../../src/email/dispatch"

jest.setTimeout(120 * 1000)

jest.mock("../../../src/email/dispatch", () => {
  const original = jest.requireActual("../../../src/email/dispatch")
  const send = jest.fn().mockResolvedValue(true)
  return {
    ...original,
    dispatchServiceEmail: send,
    dispatchServiceEmails: async (messages: unknown[], container: unknown) => {
      await Promise.all(messages.map((message) => send(message, container)))
    },
  }
})

const sentMetrics = (spy: jest.Mock) =>
  spy.mock.calls.map(([payload]) => payload.metricName as string)

const eventually = async (check: () => void, tries = 40) => {
  for (let i = 0; ; i++) {
    try {
      return check()
    } catch (error) {
      if (i >= tries) {
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    const spy = jest.mocked(dispatchServiceEmail)
    const sentEvent = (metricName: string) =>
      spy.mock.calls.find(([payload]) => payload.metricName === metricName)?.[0]

    beforeAll(async () => {
      process.env.SMTP_ENABLED = "true"
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    afterAll(() => { delete process.env.SMTP_ENABLED })
    beforeEach(() => spy.mockClear())

    it("sends the received and internal notice emails on application, then approved and the order event", async () => {
      const buyer = await createApplicant({ api, world: w, email: "emails-approved@example.com" })
      await eventually(() => {
        expect(sentEvent("Wholesale Application Received")?.profile.email).toBe(buyer.email)
        expect(sentEvent("Wholesale Application Internal Notice")?.profile.email).toBe(
          process.env.WHOLESALE_NOTIFY_EMAIL || "cafes@guiruimatcha.com",
        )
      })

      await api.post(`/admin/companies/${buyer.companyId}/approve`, {}, adminHeaders)
      await eventually(() => {
        expect(sentEvent("Wholesale Application Approved")?.profile.email).toBe(buyer.email)
      })

      spy.mockClear()
      await placeWholesaleOrder({ api, w, buyer })
      await eventually(() => {
        expect(sentMetrics(spy)).toContain("Wholesale Order Placed")
      })
      expect(sentMetrics(spy)).not.toContain("Placed Order")
      expect(sentMetrics(spy)).not.toContain("Ordered Product")
      expect(sentEvent("Wholesale Order Placed")?.properties.CompanyName).toBe("Test Cafe")
    })

    it("sends the rejected email with the reason", async () => {
      const buyer = await createApplicant({ api, world: w, email: "emails-rejected@example.com" })
      const reason = "Out of area"
      await api.post(
        `/admin/companies/${buyer.companyId}/reject`,
        { reason },
        adminHeaders,
      )
      await eventually(() => {
        expect(sentEvent("Wholesale Application Rejected")).toMatchObject({
          profile: { email: buyer.email },
          properties: { Reason: reason },
        })
      })
    })

    it("omits Reason when rejecting an approved company without a reason", async () => {
      const buyer = await createApplicant({ api, world: w, email: "emails-no-reason@example.com" })
      const notes = "Internal approval notes for staff only"
      const approved = await api.post(
        `/admin/companies/${buyer.companyId}/approve`,
        { notes },
        adminHeaders,
      )
      expect(approved.data.company.notes).toBe(notes)

      await api.post(`/admin/companies/${buyer.companyId}/reject`, {}, adminHeaders)
      await eventually(() => {
        const rejected = sentEvent("Wholesale Application Rejected")
        expect(rejected?.profile.email).toBe(buyer.email)
        expect(rejected?.properties).not.toHaveProperty("Reason")
      })
    })
  },
})
