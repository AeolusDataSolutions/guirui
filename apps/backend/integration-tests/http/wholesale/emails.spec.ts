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

    it("emails tracking when the order ships, and shows it on the buyer's order", async () => {
      const buyer = await createApplicant({ api, world: w, email: "emails-shipped@example.com" })
      await api.post(`/admin/companies/${buyer.companyId}/approve`, {}, adminHeaders)
      const order = await placeWholesaleOrder({ api, w, buyer })
      const { payment_collections } = (
        await api.get(`/admin/orders/${order.id}?fields=*payment_collections.payments`, adminHeaders)
      ).data.order
      const payment = payment_collections[0].payments[0]
      if (!payment.captured_at) {
        await api.post(`/admin/payments/${payment.id}/capture`, {}, adminHeaders)
      }

      const items = order.items.map(({ id, quantity }) => ({ id, quantity }))
      const fulfilled = await api.post(
        `/admin/orders/${order.id}/fulfillments?fields=*fulfillments`,
        { items },
        adminHeaders,
      )
      const fulfillmentId = fulfilled.data.order.fulfillments[0].id
      const label = {
        tracking_number: "GFUS0001",
        tracking_url: "https://chitchats.com/tracking/ABC",
        label_url: "https://labels.example.com/private.pdf",
      }
      spy.mockClear()
      await api.post(
        `/admin/orders/${order.id}/fulfillments/${fulfillmentId}/shipments`,
        { items, labels: [label] },
        adminHeaders,
      )

      await eventually(() => {
        expect(sentEvent("Wholesale Order Shipped")).toMatchObject({
          profile: { email: buyer.email },
          uniqueId: `wholesale-shipped-${fulfillmentId}`,
          properties: {
            CompanyName: "Test Cafe",
            Tracking: [{ Number: label.tracking_number, URL: label.tracking_url }],
            Items: [{ Quantity: items[0].quantity }],
          },
        })
      })
      expect(sentMetrics(spy)).not.toContain("Shipped Order")

      // The same fields apps/wholesale/src/lib/data/orders.ts asks for.
      const fields = [
        "id",
        "shipped_at",
        "delivered_at",
        "canceled_at",
        "labels.tracking_number",
        "labels.tracking_url",
      ].map((field) => `+fulfillments.${field}`)
      const seen = (
        await api.get(`/store/orders/${order.id}?fields=${encodeURIComponent(fields.join(","))}`, buyer.headers)
      ).data.order.fulfillments
      expect(seen).toHaveLength(1)
      expect(seen[0].shipped_at).toBeTruthy()
      expect(seen[0].labels).toEqual([
        expect.objectContaining({
          tracking_number: label.tracking_number,
          tracking_url: label.tracking_url,
        }),
      ])
      expect(JSON.stringify(seen)).not.toContain(label.label_url)

      spy.mockClear()
      await api.post(
        `/admin/orders/${order.id}/fulfillments/${fulfillmentId}/mark-as-delivered`,
        {},
        adminHeaders,
      )
      await eventually(() => {
        expect(sentEvent("Wholesale Order Delivered")).toMatchObject({
          profile: { email: buyer.email },
          uniqueId: `wholesale-delivered-${fulfillmentId}`,
          properties: { CompanyName: "Test Cafe", Items: [{ Quantity: items[0].quantity }] },
        })
      })
      expect(sentMetrics(spy)).not.toContain("Delivered Order")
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
