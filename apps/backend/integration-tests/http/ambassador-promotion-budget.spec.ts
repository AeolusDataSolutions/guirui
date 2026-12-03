import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { adminHeaders, createAdminUser } from "../utils/admin"
import {
  buildWholesaleWorld,
  createCart,
  prepareCartForCompletion,
  type WholesaleWorld,
} from "../utils/wholesale-world"

jest.setTimeout(180 * 1000)

const CODE = "AMB15TEST"
const OTHER_CODE = "AMB15OTHER"
const CART_FIELDS = "+email,+discount_total,+promotions.code"

// Proves how Medusa 2.23 treats an ambassador code whose campaign budget is
// use_by_attribute on customer_email, limit 1. The storefront relies on this.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const attempt = (call: Promise<any>) =>
      call.then(
        (res) => ({ status: res.status, data: res.data }),
        (err) => {
          if (!err.response) {
            throw err
          }
          return { status: err.response.status, data: err.response.data }
        },
      )

    const newCart = async (email?: string) => {
      const cart = await createCart({
        api,
        regionId: w.regionId,
        headers: w.retail.headers,
        email: email as string,
      })
      await api.post(
        `/store/carts/${cart.id}/line-items`,
        { variant_id: w.retail.variantId, quantity: 1 },
        w.retail.headers,
      )
      return cart.id as string
    }

    const applyCode = (cartId: string, code: string) =>
      attempt(
        api.post(
          `/store/carts/${cartId}?fields=${CART_FIELDS}`,
          { promo_codes: [code] },
          w.retail.headers,
        ),
      )

    const setEmail = (cartId: string, email: string) =>
      attempt(
        api.post(
          `/store/carts/${cartId}?fields=${CART_FIELDS}`,
          { email },
          w.retail.headers,
        ),
      )

    const getCart = async (cartId: string) =>
      (
        await api.get(
          `/store/carts/${cartId}?fields=${CART_FIELDS}`,
          w.retail.headers,
        )
      ).data.cart

    const codesOf = (cart: any) => (cart.promotions ?? []).map((p) => p.code)

    const complete = (cartId: string) =>
      attempt(api.post(`/store/carts/${cartId}/complete`, {}, w.retail.headers))

    const pay = (cartId: string) =>
      prepareCartForCompletion({
        api,
        headers: w.retail.headers,
        cartId,
        shippingOptionId: w.wholesale.shippingOptionId,
      })

    beforeAll(async () => {
      await createAdminUser(adminHeaders, getContainer())
      w = await buildWholesaleWorld({
        api,
        adminHeaders,
        container: getContainer(),
      })

      const campaign = (
        await api.post(
          "/admin/campaigns",
          {
            name: "Ambassador pilot",
            campaign_identifier: "ambassador-pilot",
            budget: {
              type: "use_by_attribute",
              attribute: "customer_email",
              limit: 1,
            },
          },
          adminHeaders,
        )
      ).data.campaign

      for (const code of [CODE, OTHER_CODE]) {
        await api.post(
          "/admin/promotions",
          {
            code,
            type: "standard",
            status: "active",
            is_automatic: false,
            campaign_id: campaign.id,
            application_method: {
              type: "percentage",
              target_type: "order",
              allocation: "across",
              value: 15,
              currency_code: "usd",
            },
          },
          adminHeaders,
        )
      }
    })

    it("rejects the code on a cart without an email", async () => {
      const cartId = await newCart()
      const res = await applyCode(cartId, CODE)
      expect(res.status).toBe(400)
      expect(res.data.type).toBe("invalid_data")
      expect(res.data.message).toBe(
        'Attribute value for "customer_email" is required by promotion campaing budget',
      )
      expect(codesOf(await getCart(cartId))).toEqual([])
    })

    it("applies once the email is set, registers usage on completion, then blocks reuse", async () => {
      const cartId = await newCart()
      expect((await setEmail(cartId, "friend-a@example.com")).status).toBe(200)

      const applied = await applyCode(cartId, CODE)
      expect(applied.status).toBe(200)
      expect(codesOf(applied.data.cart)).toEqual([CODE])
      expect(applied.data.cart.discount_total).toBeGreaterThan(0)

      await pay(cartId)
      const done = await complete(cartId)
      expect(done.status).toBe(200)
      expect(done.data.type).toBe("order")

      // A second cart for the same email.
      const again = await newCart("friend-a@example.com")
      // Not an error: Medusa answers 200 and silently leaves the code off.
      const res = await applyCode(again, CODE)
      expect(res.status).toBe(200)
      expect(codesOf(res.data.cart)).toEqual([])
      expect(res.data.cart.discount_total).toBe(0)
      expect(codesOf(await getCart(again))).toEqual([])

      // Another ambassador code in the same campaign is also used up.
      const other = await applyCode(again, OTHER_CODE)
      expect(other.status).toBe(200)
      expect(codesOf(await getCart(again))).toEqual([])
    })

    it("still gives a different email its own discount", async () => {
      const cartId = await newCart("friend-b@example.com")
      const res = await applyCode(cartId, CODE)
      expect(res.status).toBe(200)
      expect(codesOf(res.data.cart)).toEqual([CODE])
      expect(res.data.cart.discount_total).toBeGreaterThan(0)
    })

    // Observed gap: changing the email does not recompute promotions, and
    // completion does not re-check the budget, so a code applied under a fresh
    // email survives a swap to an email that already used one.
    it("keeps the code when the email is swapped to a used one afterwards", async () => {
      const cartId = await newCart("friend-c@example.com")
      expect((await applyCode(cartId, CODE)).status).toBe(200)

      const res = await setEmail(cartId, "friend-a@example.com")
      expect(res.status).toBe(200)
      expect(codesOf(res.data.cart)).toEqual([CODE])
      expect(res.data.cart.discount_total).toBe(15)

      await pay(cartId)
      const done = await complete(cartId)
      expect(done.status).toBe(200)
      expect(done.data.type).toBe("order")
    })
  },
})
