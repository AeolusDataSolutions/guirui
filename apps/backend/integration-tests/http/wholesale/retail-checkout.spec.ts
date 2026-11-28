import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import {
  buildWholesaleWorld,
  placeOrderThrough,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

// Proves the merged completion hook (wholesale gate, US tax ZIP check, starter
// approval check) does not block a plain retail checkout.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("completes a plain retail cart end to end", async () => {
      const order = await placeOrderThrough({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email: "guest@example.com",
        variantId: w.retail.variantId,
        shippingOptionId: w.wholesale.shippingOptionId,
      })
      expect(order.id).toBeTruthy()
    })
  },
})
