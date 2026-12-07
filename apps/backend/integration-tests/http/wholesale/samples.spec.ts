import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import releaseWholesaleSampleBox from "../../../src/migration-scripts/release-2026-12-05-wholesale-sample-box"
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
    const ordered = async () =>
      (await api.get("/store/wholesale/samples", buyer.headers)).data.ordered_variant_ids
    /** Pays for the cart with the system provider, as a buyer who owes shipping does. */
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
      await releaseWholesaleSampleBox({ container })

      const { data: products } = await container
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "product",
          fields: ["id", "variants.id"],
          filters: { handle: "free-sample-box" },
        })
      expect(products).toHaveLength(1)
      expect(products[0].variants).toHaveLength(1)
      boxId = products[0].variants[0]!.id

      // The live standard option after release 2026-12-05, then the shipping policy.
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

    it("charges shipping for the box on the wholesale site and the retail rate on the retail site", async () => {
      const shippingTotal = async (headers, variantId: string) => {
        const cart = await createCart({ api, regionId: w.regionId, headers, email: buyer.email })
        if (variantId !== w.retail.variantId) {
          await add(cart.id, variantId)
        }
        const { shipping_options: options } = (
          await api.get(`/store/shipping-options?cart_id=${cart.id}`, headers)
        ).data
        const [cheapest] = [...options].sort((a, b) => a.amount - b.amount)
        const { data } = await api.post(
          `/store/carts/${cart.id}/shipping-methods`,
          { option_id: cheapest.id },
          headers,
        )
        return data.cart.shipping_total
      }
      expect(await shippingTotal(buyer.headers, boxId)).toBe(13.65)
      // An empty retail cart is below the order total that makes shipping free.
      expect(await shippingTotal(w.retail.headers, w.retail.variantId)).toBe(5)
    })

    it("lists the box free to an approved buyer and only mentions them in public", async () => {
      const { data } = await api.get(
        `/store/products?handle=free-sample-box&region_id=${w.regionId}&fields=*variants.calculated_price`,
        buyer.headers,
      )
      expect(data.products[0].variants.map(({ calculated_price }) => calculated_price.calculated_amount))
        .toEqual([0])

      const range = (await api.get("/store/wholesale/range", w.wholesale.headers)).data
      expect(range.has_samples).toBe(true)
      expect(JSON.stringify(range.range)).not.toContain("free-sample-box")
    })

    it("allows one box in a cart", async () => {
      const cart = await newCart()
      const { data } = await add(cart.id, boxId)
      expect(data.cart.total).toBe(0)

      const limit = [400, "The free sample box is limited to one per business."]
      const twice = await failure(add(cart.id, boxId))
      expect([twice.status, twice.data.message]).toEqual(limit)
      const two = await failure(
        api.post(
          `/store/carts/${cart.id}/line-items/${data.cart.items[0].id}`,
          { quantity: 2 },
          buyer.headers,
        ),
      )
      expect([two.status, two.data.message]).toEqual(limit)
    })

    it("takes a box order that pays only shipping, fulfills it, and allows no second box until it is canceled", async () => {
      expect(await ordered()).toEqual([])
      const spare = await newCart()
      await add(spare.id, boxId)

      const cart = await newCart()
      await add(cart.id, boxId)
      const { data } = await complete(cart.id)
      expect(data.type).toBe("order")
      expect(data.order.total).toBe(13.65)
      expect(await ordered()).toEqual([boxId])

      const again = await newCart()
      const refused = await failure(add(again.id, boxId))
      expect([refused.status, refused.data.message]).toEqual([
        400, "Your business has already ordered its free sample box.",
      ])

      // A cart filled before the first order is checked again when it completes.
      expect((await failure(complete(spare.id))).status).toBe(400)

      await api.post(`/admin/orders/${data.order.id}/cancel`, {}, adminHeaders)
      expect(await ordered()).toEqual([])
      const reordered = (await complete(spare.id)).data.order

      const { order } = (
        await api.get(
          `/admin/orders/${reordered.id}?fields=*items,*payment_collections,*payment_collections.payments`,
          adminHeaders,
        )
      ).data
      // The box is free but its shipping is not, so the order has a payment to capture.
      await api.post(
        `/admin/payments/${order.payment_collections[0].payments[0].id}/capture`,
        {},
        adminHeaders,
      )
      const location = (await api.get("/admin/stock-locations", adminHeaders)).data.stock_locations[0]
      const fulfilled = await api.post(
        `/admin/orders/${order.id}/fulfillments`,
        {
          location_id: location.id,
          items: order.items.map(({ id, quantity }) => ({ id, quantity })),
        },
        adminHeaders,
      )
      expect(fulfilled.status).toBe(200)
    })

    it("still refuses to fulfill an unpaid order that costs money", async () => {
      expect((await failure(api.get("/store/wholesale/samples", w.wholesale.headers))).status).toBe(401)
      const cart = await newCart()
      await add(cart.id, w.wholesale.variantId)
      const refused = await failure(complete(cart.id, false))
      expect(refused.status).toBe(400)
    })
  },
})
