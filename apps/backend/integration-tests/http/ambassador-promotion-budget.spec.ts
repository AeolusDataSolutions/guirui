import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../utils/admin"
import { assertPromotionAttributeBudgets } from "../../src/workflows/hooks/assert-promotion-attribute-budgets"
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
// Medusa already drops the code when the cart email changes to a used one; the
// completion check covers the remaining case of two carts holding the code.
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

    // The database is restored between tests, so each scenario sets up its own
    // earlier use.
    const useCodeOnce = async (email: string) => {
      const cartId = await newCart(email)
      expect((await applyCode(cartId, CODE)).status).toBe(200)
      await pay(cartId)
      expect((await complete(cartId)).status).toBe(200)
    }

    it("drops the code when the email is swapped to a used one", async () => {
      await useCodeOnce("friend-a@example.com")

      const cartId = await newCart("friend-c@example.com")
      expect((await applyCode(cartId, CODE)).status).toBe(200)

      const res = await setEmail(cartId, "friend-a@example.com")
      expect(res.status).toBe(200)
      expect(codesOf(res.data.cart)).toEqual([])
      expect(res.data.cart.discount_total).toBe(0)
    })

    // Two carts for one email can both hold the code, since usage is only
    // counted at completion. Medusa recomputes promotions as the second cart is
    // paid, so it loses the code instead of reusing it.
    it("completes a second cart for a used email without the discount", async () => {
      const first = await newCart("friend-d@example.com")
      const second = await newCart("friend-d@example.com")
      expect((await applyCode(first, CODE)).status).toBe(200)
      expect((await applyCode(second, CODE)).status).toBe(200)

      await pay(first)
      expect((await complete(first)).status).toBe(200)

      await pay(second)
      expect(codesOf(await getCart(second))).toEqual([])
      const done = await complete(second)
      expect(done.status).toBe(200)
      expect(done.data.order.discount_total).toBe(0)
    })

    // Safety net behind the two scenarios above: if a cart ever reaches
    // completion holding a code its email already used (here forced by editing
    // the cart behind Medusa's back), the completion check refuses it.
    describe("assertPromotionAttributeBudgets", () => {
      const forceEmail = async (cartId: string, email: string) => {
        const container = getContainer()
        await container.resolve(Modules.CART).updateCarts(cartId, { email })
        return container
      }

      it("refuses a code the cart email already used", async () => {
        await useCodeOnce("friend-a@example.com")
        const cartId = await newCart("friend-c@example.com")
        expect((await applyCode(cartId, CODE)).status).toBe(200)

        const container = await forceEmail(cartId, "friend-a@example.com")
        expect(codesOf(await getCart(cartId))).toEqual([CODE])
        await expect(
          assertPromotionAttributeBudgets(container, cartId),
        ).rejects.toMatchObject({
          type: "not_allowed",
          message: `The code ${CODE} has already been used with this email address. Remove it to place your order`,
        })
      })

      it("also refuses a differently cased email", async () => {
        await useCodeOnce("friend-a@example.com")
        const cartId = await newCart("friend-c@example.com")
        expect((await applyCode(cartId, CODE)).status).toBe(200)

        const container = await forceEmail(cartId, "Friend-A@Example.com")
        await expect(
          assertPromotionAttributeBudgets(container, cartId),
        ).rejects.toMatchObject({ type: "not_allowed" })
      })

      // Usage is stored under the email exactly as the first cart had it, so
      // a mixed-case first order must still block the lowercased email.
      it("refuses a lowercased email when the earlier order was mixed case", async () => {
        await useCodeOnce("Friend-M@Example.com")
        const cartId = await newCart("friend-c@example.com")
        expect((await applyCode(cartId, CODE)).status).toBe(200)

        const container = await forceEmail(cartId, "friend-m@example.com")
        await expect(
          assertPromotionAttributeBudgets(container, cartId),
        ).rejects.toMatchObject({
          type: "not_allowed",
          message: `The code ${CODE} has already been used with this email address. Remove it to place your order`,
        })
      })

      it("matches an email containing LIKE wildcards literally", async () => {
        await useCodeOnce("friendyx@example.com")
        const cartId = await newCart("friend-c@example.com")
        expect((await applyCode(cartId, CODE)).status).toBe(200)

        const container = await forceEmail(cartId, "friend_x@example.com")
        await expect(
          assertPromotionAttributeBudgets(container, cartId),
        ).resolves.toBeUndefined()
      })

      it("allows an email that has not used the code", async () => {
        await useCodeOnce("friend-a@example.com")
        const cartId = await newCart("friend-c@example.com")
        expect((await applyCode(cartId, CODE)).status).toBe(200)

        await expect(
          assertPromotionAttributeBudgets(getContainer(), cartId),
        ).resolves.toBeUndefined()
      })
    })
  },
})
