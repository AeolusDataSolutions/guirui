import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import releaseWholesaleSampleBox from "../../../src/migration-scripts/release-2026-12-05-wholesale-sample-box"
import releasePaidSampleBox from "../../../src/migration-scripts/release-2026-12-19-paid-sample-box"
import createSampleBoxCoupon from "../../../src/scripts/create-sample-box-coupon"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { createApplicant } from "../../utils/wholesale-approval"
import { applyShippingPolicy, useLiveShippingPrices } from "../../utils/wholesale-shipping"
import {
  buildWholesaleWorld,
  createCart,
  prepareCartForCompletion,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld
    let buyer: Awaited<ReturnType<typeof createApplicant>>
    let boxId: string

    const failure = (promise) => promise.catch((error) => error.response)
    const newCart = () =>
      createCart({ api, regionId: w.regionId, headers: buyer.headers, email: buyer.email })
    const add = (cartId: string, variantId: string, quantity = 1) =>
      api.post(
        `/store/carts/${cartId}/line-items`,
        { variant_id: variantId, quantity },
        buyer.headers,
      )
    const applyPromo = (cartId: string, code: string) =>
      api.post(
        `/store/carts/${cartId}`,
        { promo_codes: [code] },
        buyer.headers,
      )
    /** Pays for the cart with the system provider. */
    const complete = async (cartId: string, pay = true) => {
      const { shipping_options: options } = (
        await api.get(`/store/shipping-options?cart_id=${cartId}`, buyer.headers)
      ).data
      const [cheapest] = [...options].sort((a, b) => a.amount - b.amount)
      if (pay) {
        await prepareCartForCompletion({
          api,
          headers: buyer.headers,
          cartId,
          shippingOptionId: cheapest.id,
        })
      } else {
        await api.post(
          `/store/carts/${cartId}/shipping-methods`,
          { option_id: cheapest.id },
          buyer.headers,
        )
      }
      return api.post(`/store/carts/${cartId}/complete`, {}, buyer.headers)
    }

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
      await releaseWholesaleSampleBox({ container })
      await releasePaidSampleBox({ container })
      await releasePaidSampleBox({ container })

      process.env.SAMPLE_BOX_COUPON_CODE = "TEST-SAMPLE-FREE"
      await createSampleBoxCoupon({ container, args: [] })

      const { data: products } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "product",
          fields: ["id", "title", "metadata", "variants.id"],
          filters: { handle: "free-sample-box" },
        })
      expect(products).toHaveLength(1)
      expect(products[0].title).toBe("Sample box")
      expect(products[0].metadata?.kind).toBeFalsy()
      expect(products[0].variants).toHaveLength(1)
      boxId = products[0].variants[0]!.id

      await useLiveShippingPrices({
        api,
        adminHeaders,
        container,
        shippingOptionId: w.wholesale.shippingOptionId,
        afterFreeShippingRelease: true,
      })
      await applyShippingPolicy(container)

      buyer = await createApplicant({ api, world: w, email: "samples@example.com" })
      await api.post(`/admin/companies/${buyer.companyId}/approve`, {}, adminHeaders)
    })

    it("lists the sample box at US$59 as a normal product", async () => {
      const { data } = await api.get(
        `/store/products?handle=free-sample-box&region_id=${w.regionId}&fields=*variants.calculated_price`,
        buyer.headers,
      )
      expect(
        data.products[0].variants.map(({ calculated_price }) => [
          calculated_price.calculated_amount,
          calculated_price.original_amount,
          Boolean(calculated_price.calculated_price?.price_list_id),
        ]),
      ).toEqual([[59, 59, true]])

      const range = (await api.get("/store/wholesale/range", w.wholesale.headers)).data
      expect(range.has_samples).toBe(false)
    })

    it("allows ordering multiple sample boxes in a cart", async () => {
      const cart = await newCart()
      const { data } = await add(cart.id, boxId, 2)
      expect(Number(data.cart.total)).toBe(118)
    })

    it("applies the one-time coupon to one box, charges shipping, and rejects reuse", async () => {
      const cart = await newCart()
      await add(cart.id, boxId, 1)
      const { data: discounted } = await applyPromo(cart.id, "TEST-SAMPLE-FREE")
      expect(Number(discounted.cart.discount_total)).toBe(59)
      expect(Number(discounted.cart.item_total)).toBe(0)

      const { shipping_options: options } = (
        await api.get(`/store/shipping-options?cart_id=${cart.id}`, buyer.headers)
      ).data
      expect(options.map((o) => [o.name, o.amount])).toEqual([
        ["Standard Ground Shipping", 13.65],
      ])

      const { data } = await complete(cart.id)
      expect(data.type).toBe("order")
      expect(Number(data.order.shipping_total)).toBe(13.65)
      expect(Number(data.order.total)).toBe(13.65)

      // One-time coupon cannot be reused after the order completes.
      const second = await newCart()
      await add(second.id, boxId, 1)
      const reused = await failure(applyPromo(second.id, "TEST-SAMPLE-FREE"))
      // Either rejected on apply, or ignored with no discount applied.
      if (reused?.status) {
        expect(reused.status).toBe(400)
      } else {
        const refreshed = (
          await api.get(`/store/carts/${second.id}`, buyer.headers)
        ).data.cart
        expect(Number(refreshed.discount_total)).toBe(0)
        expect(Number(refreshed.total)).toBe(59)
      }
    })

    it("still refuses to complete an unpaid order that costs money", async () => {
      expect((await failure(api.get("/store/wholesale/samples", w.wholesale.headers))).status).toBe(401)
      const cart = await newCart()
      await add(cart.id, w.wholesale.variantId)
      const refused = await failure(complete(cart.id, false))
      expect(refused.status).toBe(400)
    })
  },
})
