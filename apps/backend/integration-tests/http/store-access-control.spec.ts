import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../utils/admin"
import {
  buildWholesaleWorld,
  createCart,
  placeOrderThrough,
  prepareCartForCompletion,
  registerBuyer,
  type WholesaleWorld,
} from "../utils/wholesale-world"

jest.setTimeout(240 * 1000)

// Regression cover for the staging chaos run: a token must not widen access to
// other shoppers' orders, cart writes must belong to the cart's customer, and a
// completed cart must not accept a new payment collection.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let owner: { customerId: string; token: string }
    let foreign: { customerId: string; token: string }

    const asCustomer = (token: string) => ({
      headers: { ...w.retail.headers.headers, Authorization: `Bearer ${token}` },
    })
    const attempt = async (promise: Promise<unknown>): Promise<any> =>
      promise.catch((error: any) => error.response)

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      owner = await registerBuyer({ api, headers: w.retail.headers, email: "access-owner@example.com" })
      foreign = await registerBuyer({ api, headers: w.retail.headers, email: "access-other@example.com" })
    })

    it("refuses writes to another customer's cart", async () => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: asCustomer(owner.token),
        email: "access-owner@example.com",
      })
      await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.retail.variantId, quantity: 1 },
        asCustomer(owner.token),
      )

      const foreignWrite = await attempt(
        api.post(
          `/store/carts/${cart.id}/line-items`,
          { variant_id: w.retail.variantId, quantity: 1 },
          asCustomer(foreign.token),
        ),
      )
      expect(foreignWrite.status).toBe(404)

      const anonymousWrite = await attempt(
        api.post(
          `/store/carts/${cart.id}/line-items`,
          { variant_id: w.retail.variantId, quantity: 1 },
          w.retail.headers,
        ),
      )
      expect(anonymousWrite.status).toBe(404)

      const anonymousRead = await attempt(api.get(`/store/carts/${cart.id}`, w.retail.headers))
      expect(anonymousRead.status).toBe(200)
    })

    it("keeps a guest cart writable with the cart id alone", async () => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email: "access-guest@example.com",
      })
      const res = await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.retail.variantId, quantity: 1 },
        w.retail.headers,
      )
      expect(res.status).toBe(200)
    })

    it("hides an account-backed order from every other caller", async () => {
      const order = await placeOrderThrough({
        api,
        regionId: w.regionId,
        headers: asCustomer(owner.token),
        email: "access-owner@example.com",
        variantId: w.retail.variantId,
        shippingOptionId: w.wholesale.shippingOptionId,
      })

      expect((await api.get(`/store/orders/${order.id}`, asCustomer(owner.token))).status).toBe(200)
      expect((await attempt(api.get(`/store/orders/${order.id}`, asCustomer(foreign.token)))).status).toBe(404)
      expect((await attempt(api.get(`/store/orders/${order.id}`, w.retail.headers))).status).toBe(404)
    })

    it("keeps the order id as the confirmation secret for guest orders", async () => {
      const order = await placeOrderThrough({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email: "access-guest-order@example.com",
        variantId: w.retail.variantId,
        shippingOptionId: w.wholesale.shippingOptionId,
      })

      expect((await api.get(`/store/orders/${order.id}`, w.retail.headers)).status).toBe(200)
    })

    it("refuses a payment collection for a completed cart", async () => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: asCustomer(owner.token),
        email: "access-owner@example.com",
      })
      await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.retail.variantId, quantity: 1 },
        asCustomer(owner.token),
      )
      await prepareCartForCompletion({
        api,
        headers: asCustomer(owner.token),
        cartId: cart.id,
        shippingOptionId: w.wholesale.shippingOptionId,
      })
      const completed = await api.post(`/store/carts/${cart.id}/complete`, {}, asCustomer(owner.token))
      expect(completed.data.type).toBe("order")

      const replay = await attempt(
        api.post("/store/payment-collections", { cart_id: cart.id }, asCustomer(owner.token)),
      )
      expect(replay.status).toBe(409)
    })
  },
})
