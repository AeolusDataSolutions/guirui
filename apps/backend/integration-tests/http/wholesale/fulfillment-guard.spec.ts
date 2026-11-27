import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import {
  buildWholesaleWorld,
  placeOrderThrough,
  placeWholesaleOrder,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

const UNPAID =
  "This wholesale order has not been paid yet, so it cannot be fulfilled."

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let buyer

    const fulfill = (order) =>
      api.post(
        `/admin/orders/${order.id}/fulfillments`,
        { items: order.items.map((item) => ({ id: item.id, quantity: item.quantity })) },
        adminHeaders,
      )

    const paymentOf = async (orderId: string) => {
      const { order } = (
        await api.get(
          `/admin/orders/${orderId}?fields=*payment_collections,*payment_collections.payments`,
          adminHeaders,
        )
      ).data
      return order.payment_collections[0]
    }

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      buyer = await createApplicant({ api, world: w, email: "pay@example.com" })
      await api.post(
        `/admin/companies/${buyer.companyId}/approve`,
        {},
        adminHeaders,
      )
    })

    it("refuses to fulfill an authorized but uncaptured wholesale order", async () => {
      const order = await placeWholesaleOrder({
        api,
        container: getContainer(),
        w,
        buyer,
      })
      await expect(fulfill(order)).rejects.toMatchObject({
        response: { status: 400, data: { message: UNPAID } },
      })
    })

    it("allows fulfillment once the payment is captured", async () => {
      const order = await placeWholesaleOrder({
        api,
        container: getContainer(),
        w,
        buyer,
      })
      const collection = await paymentOf(order.id)
      expect(collection.status).toBe("authorized")
      await api.post(
        `/admin/payments/${collection.payments[0].id}/capture`,
        {},
        adminHeaders,
      )
      const captured = await paymentOf(order.id)
      expect(captured.status).toBe("completed")

      const res = await fulfill(order)
      expect(res.status).toBe(200)
    })

    it("does not interfere with retail order fulfillment", async () => {
      const order = await placeOrderThrough({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email: "retail@example.com",
        variantId: w.retail.variantId,
        shippingOptionId: w.wholesale.shippingOptionId,
      })
      const res = await fulfill(order)
      expect(res.status).toBe(200)
    })
  },
})
