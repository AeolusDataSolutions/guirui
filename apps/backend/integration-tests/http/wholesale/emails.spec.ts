import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import { placeWholesaleOrder, buildWholesaleWorld, type WholesaleWorld } from "../../utils/wholesale-world"
import * as klaviyo from "../../../src/utils/klaviyo"

jest.setTimeout(120 * 1000)

jest.mock("../../../src/utils/klaviyo", () => ({
  ...jest.requireActual("../../../src/utils/klaviyo"),
  dispatchKlaviyoEvent: jest.fn().mockResolvedValue(true),
}))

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

// Auth budget: two buyers at two requests each.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    const spy = klaviyo.dispatchKlaviyoEvent as jest.Mock

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("sends the received and internal notice emails on application, then approved and the order event", async () => {
      const buyer = await createApplicant({ api, world: w, email: "emails-approved@example.com" })
      await eventually(() => {
        expect(sentMetrics(spy)).toEqual(
          expect.arrayContaining([
            "Wholesale Application Received",
            "Wholesale Application Internal Notice",
          ]),
        )
      })

      await api.post(`/admin/companies/${buyer.companyId}/approve`, {}, adminHeaders)
      await eventually(() => {
        expect(sentMetrics(spy)).toContain("Wholesale Application Approved")
      })

      spy.mockClear()
      await placeWholesaleOrder({ api, w, buyer })
      await eventually(() => {
        expect(sentMetrics(spy)).toContain("Wholesale Order Placed")
      })
      expect(sentMetrics(spy)).not.toContain("Placed Order")
      expect(sentMetrics(spy)).not.toContain("Ordered Product")
      const placed = spy.mock.calls.find(([p]) => p.metricName === "Wholesale Order Placed")![0]
      expect(placed.properties.CompanyName).toBe("Test Cafe")
    })

    it("sends the rejected email with the reason", async () => {
      const buyer = await createApplicant({ api, world: w, email: "emails-rejected@example.com" })
      spy.mockClear()
      await api.post(
        `/admin/companies/${buyer.companyId}/reject`,
        { reason: "Out of area" },
        adminHeaders,
      )
      await eventually(() => {
        expect(sentMetrics(spy)).toContain("Wholesale Application Rejected")
      })
    })
  },
})
